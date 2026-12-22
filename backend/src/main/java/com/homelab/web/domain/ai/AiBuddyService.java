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
    private static final Pattern BUDDY_TAG_PATTERN =
            Pattern.compile("^\\s*\\[BUDDY:(buggy|lumo|pip)]\\s*", Pattern.CASE_INSENSITIVE);
    private static final int MAX_PREFIX_BUFFER = 24;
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

    public SseEmitter streamChat(AiChatRequest request, String clientIp, boolean isAdmin) {
        ensureEnabled();
        String initialBuddy = request.buddyId() != null ? request.buddyId() : "buggy";

        // 동시성 슬롯 먼저 확보 -> 한도 초과 시 release 후 예외 (AI_BUSY 시 한도 미차감)
        if (!concurrencyGuard.tryAcquire()) {
            recordLog(initialBuddy, request.message(), "BUSY", 0, isAdmin);
            throw new BusinessException(ErrorCode.AI_BUSY);
        }

        final LocalDate consumedDate;
        RagPromptBundle bundle;
        try {
            try {
                consumedDate = quotaLimiter.checkAndConsume(clientIp, isAdmin);
            } catch (BusinessException ex) {
                recordLog(initialBuddy, request.message(), "RATE_LIMITED", 0, isAdmin);
                throw ex;
            }
            try {
                bundle = ragContextBuilder.build(
                        request.message(),
                        request.buddyId(),
                        request.contextType(),
                        request.contextSlug()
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
                                delta -> {
                                    sendDelta(emitter, emitterLock, delta);
                                    appendAnswer(answerAccumulator, delta);
                                    firstDeltaSent.set(true);
                                },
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
                                        sendDelta(emitter, emitterLock, delta);
                                        appendAnswer(answerAccumulator, delta);
                                        firstDeltaSent.set(true);
                                        return;
                                    }
                                    prefixBuffer.append(delta);
                                    String buffered = prefixBuffer.toString();
                                    String trimmedLeading = buffered.stripLeading();

                                    boolean maybeTag = trimmedLeading.isEmpty()
                                            || ("[BUDDY:".startsWith(trimmedLeading.toUpperCase(Locale.ROOT)))
                                            || trimmedLeading.toUpperCase(Locale.ROOT).startsWith("[BUDDY:");

                                    Matcher matcher = BUDDY_TAG_PATTERN.matcher(buffered);
                                    if (matcher.find()) {
                                        String chosen = matcher.group(1).toLowerCase(Locale.ROOT);
                                        String rest = buffered.substring(matcher.end());
                                        finalBuddy.set(chosen);
                                        sendMeta(emitter, emitterLock, chosen, bundle);
                                        metaSent.set(true);
                                        if (!rest.isEmpty()) {
                                            sendDelta(emitter, emitterLock, rest);
                                            appendAnswer(answerAccumulator, rest);
                                            firstDeltaSent.set(true);
                                        }
                                        prefixBuffer.setLength(0);
                                    } else if (!maybeTag || buffered.length() >= MAX_PREFIX_BUFFER) {
                                        sendMeta(emitter, emitterLock, bundle.buddyId(), bundle);
                                        metaSent.set(true);
                                        if (!buffered.isEmpty()) {
                                            sendDelta(emitter, emitterLock, buffered);
                                            appendAnswer(answerAccumulator, buffered);
                                            firstDeltaSent.set(true);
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
                                sendDelta(emitter, emitterLock, parsed.cleanText());
                                appendAnswer(answerAccumulator, parsed.cleanText());
                                firstDeltaSent.set(true);
                            }
                        }
                    }

                    // <think> 추론으로 토큰이 모두 소진되어 실제 답변이 0글자인 경우 실패 처리 및 한도 환불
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

    private ParsedBuddyPrefix extractBuddyPrefix(String text, String fallbackBuddyId) {
        if (text == null) {
            return new ParsedBuddyPrefix(fallbackBuddyId, "");
        }
        Matcher matcher = BUDDY_TAG_PATTERN.matcher(text);
        if (matcher.find()) {
            String chosen = matcher.group(1).toLowerCase(Locale.ROOT);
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
