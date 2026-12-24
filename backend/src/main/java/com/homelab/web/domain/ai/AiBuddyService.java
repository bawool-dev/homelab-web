package com.homelab.web.domain.ai;

import com.homelab.web.domain.ai.HomelabRagContextBuilder.RagPromptBundle;
import com.homelab.web.domain.ai.dto.AiChatRequest;
import com.homelab.web.domain.ai.dto.AiFeedbackRequest;
import com.homelab.web.domain.ai.dto.AiFeedbackResponse;
import com.homelab.web.domain.ai.dto.AiStatusResponse;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class AiBuddyService {

    private static final Logger log = LoggerFactory.getLogger(AiBuddyService.class);
    // 여는/닫는 마크다운 래퍼(**, *, `)는 같은 줄에서 정확히 쌍으로만 매칭해 본문 첫 줄의 **·`·* 기호를 삼키지 않도록 보호
    private static final Pattern BUDDY_TAG_PATTERN = Pattern.compile(
            "^[\\t \\r\\n]*(?:(\\*\\*|\\*|`)\\[BUDDY:(buggy|lumo|pip)]\\1|\\[BUDDY:(buggy|lumo|pip)])[\\t \\r\\n]*",
            Pattern.CASE_INSENSITIVE
    );
    private static final int MAX_PREFIX_BUFFER = 32;
    private static final long HEARTBEAT_INTERVAL_SECONDS = 5L;
    private static final int QUERY_LOG_RETENTION_DAYS = 90;
    private static final int MAX_STORED_ANSWER_CHARS = 2000;
    private static final int MAX_REFERENCED_SLUGS_CHARS = 300;

    private final AiProperties properties;
    private final HomelabRagContextBuilder ragContextBuilder;
    private final OpenAiCompatLlmClient llmClient;
    private final AiDailyQuotaLimiter quotaLimiter;
    private final AiQueryLogRepository queryLogRepository;
    private final Clock clock;
    private final Semaphore concurrencyGuard;
    private final ExecutorService streamExecutor;
    private final ScheduledExecutorService heartbeatScheduler;

    public AiBuddyService(
            AiProperties properties,
            HomelabRagContextBuilder ragContextBuilder,
            OpenAiCompatLlmClient llmClient,
            AiDailyQuotaLimiter quotaLimiter,
            AiQueryLogRepository queryLogRepository,
            Clock clock
    ) {
        this.properties = properties;
        this.ragContextBuilder = ragContextBuilder;
        this.llmClient = llmClient;
        this.quotaLimiter = quotaLimiter;
        this.queryLogRepository = queryLogRepository;
        this.clock = clock;
        this.concurrencyGuard = new Semaphore(properties.getMaxConcurrent(), true);
        this.streamExecutor = Executors.newVirtualThreadPerTaskExecutor();
        this.heartbeatScheduler = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "ai-sse-heartbeat");
            t.setDaemon(true);
            return t;
        });
    }

    public AiStatusResponse getStatus() {
        return new AiStatusResponse(
                properties.isEnabled(),
                properties.getModel(),
                properties.getMaxConcurrent(),
                concurrencyGuard.availablePermits()
        );
    }

    boolean tryAcquireSlot() {
        return concurrencyGuard.tryAcquire();
    }

    void releaseSlot() {
        concurrencyGuard.release();
    }

    public SseEmitter streamChat(AiChatRequest request, String clientIp, boolean isAdmin) {
        ensureEnabled();
        String initialBuddy = request.buddyId() != null ? request.buddyId() : "buggy";

        // 동시성 슬롯 먼저 확보 -> 한도 초과 시 release 후 예외 (AI_BUSY 시 한도 미차감)
        // BUSY/RATE_LIMITED 차단 요청은 DB 오염·디스크 소진 방지를 위해 ai_query_log에 적재하지 않고 인메모리 카운터로만 집계
        if (!concurrencyGuard.tryAcquire()) {
            quotaLimiter.recordBusy();
            log.debug("AI chat rejected (BUSY): buddy={}, isAdmin={}", initialBuddy, isAdmin);
            throw new BusinessException(ErrorCode.AI_BUSY);
        }

        final LocalDate consumedDate;
        RagPromptBundle bundle;
        try {
            try {
                consumedDate = quotaLimiter.checkAndConsume(clientIp, isAdmin);
            } catch (BusinessException ex) {
                quotaLimiter.recordRateLimited();
                log.debug("AI chat rejected (RATE_LIMITED): buddy={}, isAdmin={}", initialBuddy, isAdmin);
                throw ex;
            }
            try {
                bundle = ragContextBuilder.build(
                        request.message(),
                        request.buddyId(),
                        request.contextType(),
                        request.contextSlug(),
                        request.lastBuddyId(),
                        request.history()
                );
            } catch (RuntimeException ex) {
                quotaLimiter.refund(clientIp, isAdmin, consumedDate);
                throw ex;
            }
        } catch (RuntimeException ex) {
            concurrencyGuard.release();
            if (!(ex instanceof BusinessException be && be.getErrorCode() == ErrorCode.AI_RATE_LIMITED)) {
                recordLog(initialBuddy, request.message(), "ERROR", 0, isAdmin);
            }
            throw ex;
        }

        long startedNs = System.nanoTime();
        long emitterTimeoutMs = (properties.getTimeoutSeconds() + 10L) * 1000L;
        SseEmitter emitter = new SseEmitter(emitterTimeoutMs);
        Object emitterLock = new Object();
        AtomicReference<Runnable> upstreamCancel = new AtomicReference<>();
        AtomicReference<ScheduledFuture<?>> heartbeatRef = new AtomicReference<>();
        AtomicBoolean cancelled = new AtomicBoolean(false);
        AtomicBoolean finished = new AtomicBoolean(false);
        AtomicBoolean firstDeltaSent = new AtomicBoolean(false);

        // permit은 작업 스레드 finally에서만 반환합니다. 타임아웃/클라이언트 종료 시에는
        // 진행 중인 LLM HTTP 스트림과 작업 스레드를 실제로 취소해 동시 추론 누적을 방지합니다.
        final Future<?> workerTask;
        try {
            workerTask = streamExecutor.submit(() -> {
                AtomicReference<String> finalBuddy = new AtomicReference<>(bundle.buddyId());
                StringBuilder answerAccumulator = new StringBuilder();
                try {
                    if (cancelled.get() || Thread.currentThread().isInterrupted()) {
                        return;
                    }
                    if (!bundle.autoRouteByLlm()) {
                        sendMeta(emitter, emitterLock, bundle.buddyId(), bundle);
                        llmClient.chatStream(
                                bundle.systemPrompt(),
                                request.history(),
                                request.message(),
                                delta -> emitDelta(emitter, emitterLock, delta, answerAccumulator, firstDeltaSent),
                                upstreamCancel
                        );
                    } else {
                        StringBuilder prefixBuffer = new StringBuilder();
                        AtomicBoolean metaSent = new AtomicBoolean(false);

                        llmClient.chatStream(
                                bundle.systemPrompt(),
                                request.history(),
                                request.message(),
                                delta -> {
                                    if (metaSent.get()) {
                                        emitDelta(emitter, emitterLock, delta, answerAccumulator, firstDeltaSent);
                                        return;
                                    }
                                    prefixBuffer.append(delta);
                                    String buffered = prefixBuffer.toString();
                                    boolean maybeTag = couldBeBuddyTagPrefix(buffered);

                                    Matcher matcher = BUDDY_TAG_PATTERN.matcher(buffered);
                                    boolean awaitingClosingWrapper = matcher.find()
                                            && matcher.end() == buffered.length()
                                            && buffered.length() < MAX_PREFIX_BUFFER
                                            && !Character.isWhitespace(buffered.charAt(buffered.length() - 1));
                                    if (!awaitingClosingWrapper && matcher.reset().find()) {
                                        String chosen = extractMatchedBuddy(matcher);
                                        String rest = buffered.substring(matcher.end());
                                        finalBuddy.set(chosen);
                                        sendMeta(emitter, emitterLock, chosen, bundle);
                                        metaSent.set(true);
                                        if (!rest.isEmpty()) {
                                            emitDelta(emitter, emitterLock, rest, answerAccumulator, firstDeltaSent);
                                        }
                                        prefixBuffer.setLength(0);
                                    } else if (!awaitingClosingWrapper && (!maybeTag || buffered.length() >= MAX_PREFIX_BUFFER)) {
                                        sendMeta(emitter, emitterLock, bundle.buddyId(), bundle);
                                        metaSent.set(true);
                                        if (!buffered.isEmpty()) {
                                            emitDelta(emitter, emitterLock, buffered, answerAccumulator, firstDeltaSent);
                                        }
                                        prefixBuffer.setLength(0);
                                    }
                                },
                                upstreamCancel
                        );

                        if (!metaSent.get()) {
                            ParsedBuddyPrefix parsed = extractBuddyPrefix(prefixBuffer.toString(), bundle.buddyId());
                            finalBuddy.set(parsed.buddyId());
                            sendMeta(emitter, emitterLock, parsed.buddyId(), bundle);
                            if (!parsed.cleanText().isEmpty()) {
                                emitDelta(emitter, emitterLock, parsed.cleanText(), answerAccumulator, firstDeltaSent);
                            }
                        }
                    }

                    // <think> 추론 또는 공백/개행만으로 실질 답변이 비어 있는 경우 실패 처리 및 한도 환불
                    if (!firstDeltaSent.get()) {
                        throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "AI 응답을 생성하지 못했습니다.");
                    }

                    String feedbackToken = UUID.randomUUID().toString();
                    AiQueryLog savedLog = recordLog(
                            finalBuddy.get(),
                            request.message(),
                            answerAccumulator.toString(),
                            bundle.referencedSlugs(),
                            "SUCCESS",
                            feedbackToken,
                            elapsedMs(startedNs),
                            isAdmin
                    );

                    Map<String, Object> donePayload = new LinkedHashMap<>();
                    donePayload.put("done", true);
                    if (savedLog != null && savedLog.getId() != null) {
                        donePayload.put("queryLogId", savedLog.getId());
                        donePayload.put("feedbackToken", feedbackToken);
                    }

                    synchronized (emitterLock) {
                        finished.set(true);
                        emitter.send(SseEmitter.event()
                                .name("done")
                                .data(donePayload, MediaType.APPLICATION_JSON));
                        emitter.complete();
                    }
                } catch (StreamClientDisconnectedException disconnected) {
                    Throwable cause = disconnected.getCause();
                    log.debug("SSE client disconnected during AI stream: {}",
                            cause != null ? cause.toString() : disconnected.getMessage(), cause);
                    finished.set(true);
                    safeComplete(emitter, emitterLock);
                } catch (BusinessException ex) {
                    finished.set(true);
                    if (!cancelled.get() && !firstDeltaSent.get()) {
                        quotaLimiter.refund(clientIp, isAdmin, consumedDate);
                    }
                    if (cancelled.get()) {
                        log.debug("AI stream cancelled or timed out");
                        recordLog(finalBuddy.get(), request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
                    } else {
                        recordLog(finalBuddy.get(), request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
                        sendErrorAndComplete(emitter, emitterLock, ex.getErrorCode().getCode(), ex.getMessage());
                    }
                } catch (Exception ex) {
                    finished.set(true);
                    if (!cancelled.get() && !firstDeltaSent.get()) {
                        quotaLimiter.refund(clientIp, isAdmin, consumedDate);
                    }
                    if (cancelled.get()) {
                        log.debug("AI stream stopped after cancellation: {}", ex.getMessage());
                        recordLog(finalBuddy.get(), request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
                    } else {
                        log.warn("Unexpected AI stream error: {}", ex.getMessage());
                        recordLog(finalBuddy.get(), request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
                        sendErrorAndComplete(emitter, emitterLock, ErrorCode.AI_UNAVAILABLE.getCode(), ErrorCode.AI_UNAVAILABLE.getDefaultMessage());
                    }
                } finally {
                    finished.set(true);
                    ScheduledFuture<?> hb = heartbeatRef.getAndSet(null);
                    if (hb != null) {
                        hb.cancel(false);
                    }
                    concurrencyGuard.release();
                }
            });
        } catch (RuntimeException ex) {
            quotaLimiter.refund(clientIp, isAdmin, consumedDate);
            concurrencyGuard.release();
            throw ex;
        }

        Runnable cancelStream = () -> {
            cancelled.set(true);
            ScheduledFuture<?> hb = heartbeatRef.getAndSet(null);
            if (hb != null) {
                hb.cancel(false);
            }
            Runnable abortHttp = upstreamCancel.getAndSet(null);
            if (abortHttp != null) {
                abortHttp.run();
            }
            workerTask.cancel(true);
        };

        // 추론 대기 중 브라우저가 탭을 닫은 경우 5초 안에 연결 종료를 감지해 슬롯을 조기 회수
        ScheduledFuture<?> heartbeat = heartbeatScheduler.scheduleAtFixedRate(() -> {
            if (cancelled.get() || finished.get()) {
                ScheduledFuture<?> self = heartbeatRef.getAndSet(null);
                if (self != null) {
                    self.cancel(false);
                }
                return;
            }
            try {
                synchronized (emitterLock) {
                    if (cancelled.get() || finished.get()) {
                        return;
                    }
                    emitter.send(SseEmitter.event().comment("keepalive"));
                }
            } catch (IOException | IllegalStateException ex) {
                log.debug("SSE keepalive detected closed client connection");
                cancelStream.run();
            }
        }, HEARTBEAT_INTERVAL_SECONDS, HEARTBEAT_INTERVAL_SECONDS, TimeUnit.SECONDS);
        heartbeatRef.set(heartbeat);
        if (finished.get() || cancelled.get()) {
            heartbeat.cancel(false);
            heartbeatRef.set(null);
        }

        emitter.onTimeout(cancelStream);
        emitter.onError(err -> cancelStream.run());

        return emitter;
    }

    @Transactional
    public AiFeedbackResponse submitFeedback(AiFeedbackRequest request) {
        AiQueryLog queryLog = queryLogRepository.findById(request.queryLogId())
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "질의 기록을 찾을 수 없습니다."));

        String storedToken = queryLog.getFeedbackToken();
        if (storedToken == null || !MessageDigest.isEqual(
                storedToken.getBytes(StandardCharsets.UTF_8),
                request.feedbackToken().getBytes(StandardCharsets.UTF_8)
        )) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "유효하지 않은 피드백 토큰입니다.");
        }

        queryLog.applyFeedback(request.feedback());
        queryLogRepository.save(queryLog);
        return new AiFeedbackResponse(queryLog.getId(), queryLog.getFeedback());
    }

    /**
     * 매일 새벽 03:30 KST에 보관 기간(90일)을 지난 AI 질문 로그를 정리합니다.
     */
    @Scheduled(cron = "0 30 3 * * *", zone = "Asia/Seoul")
    public void purgeExpiredQueryLogs() {
        LocalDateTime cutoff = LocalDateTime.now(clock).minusDays(QUERY_LOG_RETENTION_DAYS);
        int deleted = queryLogRepository.deleteOlderThan(cutoff);
        if (deleted > 0) {
            log.info("Purged {} expired AI query logs older than {}", deleted, cutoff);
        }
    }

    private AiQueryLog recordLog(String buddyId, String question, String status, int latencyMs, boolean isAdmin) {
        return recordLog(buddyId, question, null, null, status, null, latencyMs, isAdmin);
    }

    private AiQueryLog recordLog(
            String buddyId,
            String question,
            String answer,
            List<String> referencedSlugs,
            String status,
            String feedbackToken,
            int latencyMs,
            boolean isAdmin
    ) {
        try {
            String safeQuestion = question == null ? "" : question.trim();
            if (safeQuestion.length() > 500) {
                safeQuestion = safeQuestion.substring(0, 500);
            }
            String safeAnswer = (answer == null || answer.isBlank()) ? null : answer.trim();
            if (safeAnswer != null && safeAnswer.length() > MAX_STORED_ANSWER_CHARS) {
                safeAnswer = safeAnswer.substring(0, MAX_STORED_ANSWER_CHARS);
            }
            String joinedRefs = formatReferencedSlugs(referencedSlugs);
            String safeBuddy = (buddyId == null || buddyId.isBlank()) ? "buggy" : buddyId;
            String safeModel = (properties.getModel() == null || properties.getModel().isBlank())
                    ? "unknown"
                    : properties.getModel();
            LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.SECONDS);

            return queryLogRepository.save(new AiQueryLog(
                    safeBuddy,
                    safeModel,
                    safeQuestion,
                    safeAnswer,
                    joinedRefs,
                    status,
                    feedbackToken,
                    latencyMs,
                    isAdmin,
                    now
            ));
        } catch (Exception ex) {
            log.warn("Failed to save AI query log: {}", ex.getMessage());
            return null;
        }
    }

    private void appendAnswer(StringBuilder accumulator, String delta) {
        if (delta == null || delta.isEmpty()) {
            return;
        }
        int remaining = MAX_STORED_ANSWER_CHARS - accumulator.length();
        if (remaining <= 0) {
            return;
        }
        if (delta.length() <= remaining) {
            accumulator.append(delta);
        } else {
            accumulator.append(delta, 0, remaining);
        }
    }

    private String formatReferencedSlugs(List<String> slugs) {
        if (slugs == null || slugs.isEmpty()) {
            return null;
        }
        StringBuilder sb = new StringBuilder();
        for (String slug : slugs) {
            if (slug == null || slug.isBlank()) continue;
            int needed = sb.isEmpty() ? slug.length() : slug.length() + 1;
            if (sb.length() + needed > MAX_REFERENCED_SLUGS_CHARS) {
                break;
            }
            if (!sb.isEmpty()) {
                sb.append(',');
            }
            sb.append(slug.trim());
        }
        return sb.isEmpty() ? null : sb.toString();
    }

    private int elapsedMs(long startedNs) {
        long ms = (System.nanoTime() - startedNs) / 1_000_000L;
        return (int) Math.min(Integer.MAX_VALUE, Math.max(0L, ms));
    }

    private void sendMeta(SseEmitter emitter, Object emitterLock, String buddyId, RagPromptBundle bundle) {
        try {
            Map<String, Object> metaPayload = Map.of(
                    "buddyId", buddyId,
                    "leadLine", ragContextBuilder.leadLine(buddyId),
                    "links", bundle.links(),
                    "citations", bundle.citations(),
                    "model", properties.getModel(),
                    "source", "rag-api"
            );
            synchronized (emitterLock) {
                emitter.send(SseEmitter.event()
                        .name("meta")
                        .data(metaPayload, MediaType.APPLICATION_JSON));
            }
        } catch (IOException | IllegalStateException ioEx) {
            throw new StreamClientDisconnectedException(ioEx);
        }
    }

    private void emitDelta(
            SseEmitter emitter,
            Object emitterLock,
            String delta,
            StringBuilder answerAccumulator,
            AtomicBoolean firstDeltaSent
    ) {
        sendDelta(emitter, emitterLock, delta);
        appendAnswer(answerAccumulator, delta);
        if (StringUtils.hasText(delta)) {
            firstDeltaSent.set(true);
        }
    }

    private void sendDelta(SseEmitter emitter, Object emitterLock, String delta) {
        try {
            synchronized (emitterLock) {
                emitter.send(SseEmitter.event()
                        .name("delta")
                        .data(Map.of("text", delta), MediaType.APPLICATION_JSON));
            }
        } catch (IOException | IllegalStateException ioEx) {
            throw new StreamClientDisconnectedException(ioEx);
        }
    }

    private boolean couldBeBuddyTagPrefix(String raw) {
        String stripped = raw.stripLeading();
        if (stripped.isEmpty()) {
            return true;
        }
        String wrapper = "";
        if (stripped.startsWith("**")) {
            wrapper = "**";
            stripped = stripped.substring(2);
        } else if (stripped.startsWith("*") || stripped.startsWith("`")) {
            wrapper = stripped.substring(0, 1);
            stripped = stripped.substring(1);
        }
        if (stripped.isEmpty()) {
            return true;
        }
        String upper = stripped.toUpperCase(Locale.ROOT);
        if ("[BUDDY:".startsWith(upper)) {
            return true;
        }
        if (!upper.startsWith("[BUDDY:")) {
            return false;
        }
        int closeIdx = upper.indexOf(']');
        if (closeIdx < 0) {
            return true;
        }
        if (wrapper.isEmpty()) {
            return true;
        }
        String afterBracket = stripped.substring(closeIdx + 1);
        return wrapper.startsWith(afterBracket) || afterBracket.startsWith(wrapper);
    }

    private String extractMatchedBuddy(Matcher matcher) {
        String group = matcher.group(2) != null ? matcher.group(2) : matcher.group(3);
        return group.toLowerCase(Locale.ROOT);
    }

    private ParsedBuddyPrefix extractBuddyPrefix(String text, String fallbackBuddyId) {
        if (text == null) {
            return new ParsedBuddyPrefix(fallbackBuddyId, "");
        }
        Matcher matcher = BUDDY_TAG_PATTERN.matcher(text);
        if (matcher.find()) {
            String chosen = extractMatchedBuddy(matcher);
            String clean = text.substring(matcher.end()).trim();
            return new ParsedBuddyPrefix(chosen, clean);
        }
        return new ParsedBuddyPrefix(fallbackBuddyId, text.trim());
    }

    private void ensureEnabled() {
        if (!properties.isEnabled()) {
            throw new BusinessException(ErrorCode.AI_DISABLED);
        }
    }

    private void safeComplete(SseEmitter emitter, Object emitterLock) {
        try {
            synchronized (emitterLock) {
                emitter.complete();
            }
        } catch (IllegalStateException ignored) {
            // 이미 타임아웃/완료된 emitter
        }
    }

    private void sendErrorAndComplete(SseEmitter emitter, Object emitterLock, String code, String message) {
        try {
            synchronized (emitterLock) {
                emitter.send(SseEmitter.event()
                        .name("error")
                        .data(Map.of("code", code, "message", message), MediaType.APPLICATION_JSON));
                emitter.complete();
            }
        } catch (IOException | IllegalStateException ignored) {
            // 이미 타임아웃/연결 종료된 emitter
        }
    }

    @PreDestroy
    void shutdown() {
        heartbeatScheduler.shutdownNow();
        streamExecutor.shutdownNow();
    }

    private record ParsedBuddyPrefix(String buddyId, String cleanText) {
    }

    private static final class StreamClientDisconnectedException extends RuntimeException {
        StreamClientDisconnectedException(Throwable cause) {
            super(cause);
        }
    }
}
