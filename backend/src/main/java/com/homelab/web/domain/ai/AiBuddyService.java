package com.homelab.web.domain.ai;

import com.homelab.web.domain.ai.HomelabRagContextBuilder.RagPromptBundle;
import com.homelab.web.domain.ai.dto.AiChatRequest;
import com.homelab.web.domain.ai.dto.AiChatResponse;
import com.homelab.web.domain.ai.dto.AiStatusResponse;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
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

    private final AiProperties properties;
    private final HomelabRagContextBuilder ragContextBuilder;
    private final OpenAiCompatLlmClient llmClient;
    private final AiDailyQuotaLimiter quotaLimiter;
    private final AiQueryLogRepository queryLogRepository;
    private final Clock clock;
    private final Semaphore concurrencyGuard;
    private final ExecutorService streamExecutor;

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
    }

    public AiStatusResponse getStatus() {
        return new AiStatusResponse(
                properties.isEnabled(),
                properties.getModel(),
                properties.getMaxConcurrent(),
                concurrencyGuard.availablePermits()
        );
    }

    public AiChatResponse chat(AiChatRequest request, String clientIp, boolean isAdmin) {
        ensureEnabled();
        String requestedBuddy = request.buddyId() != null ? request.buddyId() : "buggy";

        // #4: 동시성 슬롯을 먼저 확보해야 AI_BUSY 시 방문자 일일 한도가 부당하게 차감되지 않습니다.
        if (!concurrencyGuard.tryAcquire()) {
            recordLog(requestedBuddy, request.message(), "BUSY", 0, isAdmin);
            throw new BusinessException(ErrorCode.AI_BUSY);
        }

        long startedNs = System.nanoTime();
        String resolvedBuddy = requestedBuddy;
        LocalDate consumedDate = null;
        try {
            try {
                consumedDate = quotaLimiter.checkAndConsume(clientIp, isAdmin);
            } catch (BusinessException ex) {
                recordLog(requestedBuddy, request.message(), "RATE_LIMITED", 0, isAdmin);
                throw ex;
            }

            RagPromptBundle bundle = ragContextBuilder.build(request.message(), request.buddyId());
            resolvedBuddy = bundle.buddyId();
            String rawAnswer = llmClient.chatComplete(bundle.systemPrompt(), request.history(), request.message());

            String answer = rawAnswer;
            if (bundle.autoRouteByLlm()) {
                ParsedBuddyPrefix parsed = extractBuddyPrefix(rawAnswer, bundle.buddyId());
                resolvedBuddy = parsed.buddyId();
                answer = parsed.cleanText();
            }

            int latencyMs = elapsedMs(startedNs);
            recordLog(resolvedBuddy, request.message(), "SUCCESS", latencyMs, isAdmin);

            return new AiChatResponse(
                    resolvedBuddy,
                    ragContextBuilder.leadLine(resolvedBuddy),
                    answer,
                    bundle.links(),
                    properties.getModel(),
                    "rag-api"
            );
        } catch (BusinessException ex) {
            if (ex.getErrorCode() != ErrorCode.AI_RATE_LIMITED) {
                quotaLimiter.refund(clientIp, isAdmin, consumedDate);
                recordLog(resolvedBuddy, request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
            }
            throw ex;
        } catch (RuntimeException ex) {
            quotaLimiter.refund(clientIp, isAdmin, consumedDate);
            recordLog(resolvedBuddy, request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
            throw ex;
        } finally {
            concurrencyGuard.release();
        }
    }

    public SseEmitter streamChat(AiChatRequest request, String clientIp, boolean isAdmin) {
        ensureEnabled();
        String initialBuddy = request.buddyId() != null ? request.buddyId() : "buggy";

        // #4: 동시성 슬롯 먼저 확보 -> 한도 초과 시 release 후 예외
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
                bundle = ragContextBuilder.build(request.message(), request.buddyId());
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
        AtomicReference<Runnable> upstreamCancel = new AtomicReference<>();
        AtomicBoolean cancelled = new AtomicBoolean(false);
        AtomicBoolean firstDeltaSent = new AtomicBoolean(false);

        // #3: permit은 작업 스레드 finally에서만 반환합니다. 타임아웃/클라이언트 종료 시에는
        // 진행 중인 LLM HTTP 스트림과 작업 스레드를 실제로 취소해 동시 추론 누적을 방지합니다.
        final Future<?> workerTask;
        try {
            workerTask = streamExecutor.submit(() -> {
                AtomicReference<String> finalBuddy = new AtomicReference<>(bundle.buddyId());
                try {
                    if (cancelled.get() || Thread.currentThread().isInterrupted()) {
                        return;
                    }
                    if (!bundle.autoRouteByLlm()) {
                        sendMeta(emitter, bundle.buddyId(), bundle);
                        llmClient.chatStream(
                                bundle.systemPrompt(),
                                request.history(),
                                request.message(),
                                delta -> {
                                    sendDelta(emitter, delta);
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
                                        sendDelta(emitter, delta);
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
                                        sendMeta(emitter, chosen, bundle);
                                        metaSent.set(true);
                                        if (!rest.isEmpty()) {
                                            sendDelta(emitter, rest);
                                            firstDeltaSent.set(true);
                                        }
                                        prefixBuffer.setLength(0);
                                    } else if (!maybeTag || buffered.length() >= MAX_PREFIX_BUFFER) {
                                        sendMeta(emitter, bundle.buddyId(), bundle);
                                        metaSent.set(true);
                                        if (!buffered.isEmpty()) {
                                            sendDelta(emitter, buffered);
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
                            sendMeta(emitter, parsed.buddyId(), bundle);
                            if (!parsed.cleanText().isEmpty()) {
                                sendDelta(emitter, parsed.cleanText());
                                firstDeltaSent.set(true);
                            }
                        }
                    }

                    recordLog(finalBuddy.get(), request.message(), "SUCCESS", elapsedMs(startedNs), isAdmin);

                    emitter.send(SseEmitter.event()
                            .name("done")
                            .data(Map.of("done", true), MediaType.APPLICATION_JSON));
                    emitter.complete();
                } catch (StreamClientDisconnectedException disconnected) {
                    log.debug("SSE client disconnected during AI stream");
                    safeComplete(emitter);
                } catch (BusinessException ex) {
                    if (!cancelled.get() && !firstDeltaSent.get()) {
                        quotaLimiter.refund(clientIp, isAdmin, consumedDate);
                    }
                    if (cancelled.get()) {
                        log.debug("AI stream cancelled or timed out");
                        recordLog(finalBuddy.get(), request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
                    } else {
                        recordLog(finalBuddy.get(), request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
                        sendErrorAndComplete(emitter, ex.getErrorCode().getCode(), ex.getMessage());
                    }
                } catch (Exception ex) {
                    if (!cancelled.get() && !firstDeltaSent.get()) {
                        quotaLimiter.refund(clientIp, isAdmin, consumedDate);
                    }
                    if (cancelled.get()) {
                        log.debug("AI stream stopped after cancellation: {}", ex.getMessage());
                        recordLog(finalBuddy.get(), request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
                    } else {
                        log.warn("Unexpected AI stream error: {}", ex.getMessage());
                        recordLog(finalBuddy.get(), request.message(), "ERROR", elapsedMs(startedNs), isAdmin);
                        sendErrorAndComplete(emitter, ErrorCode.AI_UNAVAILABLE.getCode(), ErrorCode.AI_UNAVAILABLE.getDefaultMessage());
                    }
                } finally {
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
            Runnable abortHttp = upstreamCancel.getAndSet(null);
            if (abortHttp != null) {
                abortHttp.run();
            }
            workerTask.cancel(true);
        };
        emitter.onTimeout(cancelStream);
        emitter.onError(err -> cancelStream.run());

        return emitter;
    }

    private void recordLog(String buddyId, String question, String status, int latencyMs, boolean isAdmin) {
        try {
            String safeQuestion = question == null ? "" : question.trim();
            if (safeQuestion.length() > 500) {
                safeQuestion = safeQuestion.substring(0, 500);
            }
            String safeBuddy = (buddyId == null || buddyId.isBlank()) ? "buggy" : buddyId;
            String safeModel = (properties.getModel() == null || properties.getModel().isBlank())
                    ? "unknown"
                    : properties.getModel();
            LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.SECONDS);

            queryLogRepository.save(new AiQueryLog(
                    safeBuddy,
                    safeModel,
                    safeQuestion,
                    status,
                    latencyMs,
                    isAdmin,
                    now
            ));
        } catch (Exception ex) {
            log.warn("Failed to save AI query log: {}", ex.getMessage());
        }
    }

    private int elapsedMs(long startedNs) {
        long ms = (System.nanoTime() - startedNs) / 1_000_000L;
        return (int) Math.min(Integer.MAX_VALUE, Math.max(0L, ms));
    }

    private void sendMeta(SseEmitter emitter, String buddyId, RagPromptBundle bundle) {
        try {
            Map<String, Object> metaPayload = Map.of(
                    "buddyId", buddyId,
                    "leadLine", ragContextBuilder.leadLine(buddyId),
                    "links", bundle.links(),
                    "model", properties.getModel(),
                    "source", "rag-api"
            );
            emitter.send(SseEmitter.event()
                    .name("meta")
                    .data(metaPayload, MediaType.APPLICATION_JSON));
        } catch (IOException | IllegalStateException ioEx) {
            throw new StreamClientDisconnectedException(ioEx);
        }
    }

    private void sendDelta(SseEmitter emitter, String delta) {
        try {
            emitter.send(SseEmitter.event()
                    .name("delta")
                    .data(Map.of("text", delta), MediaType.APPLICATION_JSON));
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

    private void safeComplete(SseEmitter emitter) {
        try {
            emitter.complete();
        } catch (IllegalStateException ignored) {
            // 이미 타임아웃/완료된 emitter
        }
    }

    private void sendErrorAndComplete(SseEmitter emitter, String code, String message) {
        try {
            emitter.send(SseEmitter.event()
                    .name("error")
                    .data(Map.of("code", code, "message", message), MediaType.APPLICATION_JSON));
            emitter.complete();
        } catch (IOException | IllegalStateException ignored) {
            // 이미 타임아웃/연결 종료된 emitter
        }
    }

    @PreDestroy
    void shutdown() {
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
