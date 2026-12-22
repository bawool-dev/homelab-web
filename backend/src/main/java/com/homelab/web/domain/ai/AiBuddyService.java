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
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;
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
    private final Semaphore concurrencyGuard;
    private final ExecutorService streamExecutor;

    public AiBuddyService(
            AiProperties properties,
            HomelabRagContextBuilder ragContextBuilder,
            OpenAiCompatLlmClient llmClient
    ) {
        this.properties = properties;
        this.ragContextBuilder = ragContextBuilder;
        this.llmClient = llmClient;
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

    public AiChatResponse chat(AiChatRequest request) {
        ensureEnabled();
        if (!concurrencyGuard.tryAcquire()) {
            throw new BusinessException(ErrorCode.AI_BUSY);
        }
        try {
            RagPromptBundle bundle = ragContextBuilder.build(request.message(), request.buddyId());
            String rawAnswer = llmClient.chatComplete(bundle.systemPrompt(), request.history(), request.message());

            String resolvedBuddy = bundle.buddyId();
            String answer = rawAnswer;
            if (bundle.autoRouteByLlm()) {
                ParsedBuddyPrefix parsed = extractBuddyPrefix(rawAnswer, bundle.buddyId());
                resolvedBuddy = parsed.buddyId();
                answer = parsed.cleanText();
            }

            return new AiChatResponse(
                    resolvedBuddy,
                    ragContextBuilder.leadLine(resolvedBuddy),
                    answer,
                    bundle.links(),
                    properties.getModel(),
                    "rag-api"
            );
        } finally {
            concurrencyGuard.release();
        }
    }

    public SseEmitter streamChat(AiChatRequest request) {
        ensureEnabled();
        if (!concurrencyGuard.tryAcquire()) {
            throw new BusinessException(ErrorCode.AI_BUSY);
        }

        RagPromptBundle bundle;
        try {
            bundle = ragContextBuilder.build(request.message(), request.buddyId());
        } catch (RuntimeException ex) {
            concurrencyGuard.release();
            throw ex;
        }

        long emitterTimeoutMs = (properties.getTimeoutSeconds() + 10L) * 1000L;
        SseEmitter emitter = new SseEmitter(emitterTimeoutMs);
        AtomicBoolean released = new AtomicBoolean(false);
        Runnable releaseOnce = () -> {
            if (released.compareAndSet(false, true)) {
                concurrencyGuard.release();
            }
        };

        emitter.onCompletion(releaseOnce);
        emitter.onTimeout(releaseOnce);
        emitter.onError(err -> releaseOnce.run());

        streamExecutor.submit(() -> {
            try {
                if (!bundle.autoRouteByLlm()) {
                    sendMeta(emitter, bundle.buddyId(), bundle);
                    llmClient.chatStream(
                            bundle.systemPrompt(),
                            request.history(),
                            request.message(),
                            delta -> sendDelta(emitter, delta)
                    );
                } else {
                    // 1-pass LLM auto-routing: inspect leading [BUDDY:xxx] tag before sending meta
                    StringBuilder prefixBuffer = new StringBuilder();
                    AtomicBoolean metaSent = new AtomicBoolean(false);

                    llmClient.chatStream(
                            bundle.systemPrompt(),
                            request.history(),
                            request.message(),
                            delta -> {
                                if (metaSent.get()) {
                                    sendDelta(emitter, delta);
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
                                    sendMeta(emitter, chosen, bundle);
                                    metaSent.set(true);
                                    if (!rest.isEmpty()) {
                                        sendDelta(emitter, rest);
                                    }
                                    prefixBuffer.setLength(0);
                                } else if (!maybeTag || buffered.length() >= MAX_PREFIX_BUFFER) {
                                    sendMeta(emitter, bundle.buddyId(), bundle);
                                    metaSent.set(true);
                                    if (!buffered.isEmpty()) {
                                        sendDelta(emitter, buffered);
                                    }
                                    prefixBuffer.setLength(0);
                                }
                            }
                    );

                    if (!metaSent.get()) {
                        ParsedBuddyPrefix parsed = extractBuddyPrefix(prefixBuffer.toString(), bundle.buddyId());
                        sendMeta(emitter, parsed.buddyId(), bundle);
                        if (!parsed.cleanText().isEmpty()) {
                            sendDelta(emitter, parsed.cleanText());
                        }
                    }
                }

                emitter.send(SseEmitter.event()
                        .name("done")
                        .data(Map.of("done", true), MediaType.APPLICATION_JSON));
                emitter.complete();
            } catch (StreamClientDisconnectedException disconnected) {
                log.debug("SSE client disconnected during AI stream");
                emitter.complete();
            } catch (BusinessException ex) {
                sendErrorAndComplete(emitter, ex.getErrorCode().getCode(), ex.getMessage());
            } catch (Exception ex) {
                log.warn("Unexpected AI stream error: {}", ex.getMessage());
                sendErrorAndComplete(emitter, ErrorCode.AI_UNAVAILABLE.getCode(), ErrorCode.AI_UNAVAILABLE.getDefaultMessage());
            } finally {
                releaseOnce.run();
            }
        });

        return emitter;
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
        } catch (IOException ioEx) {
            throw new StreamClientDisconnectedException(ioEx);
        }
    }

    private void sendDelta(SseEmitter emitter, String delta) {
        try {
            emitter.send(SseEmitter.event()
                    .name("delta")
                    .data(Map.of("text", delta), MediaType.APPLICATION_JSON));
        } catch (IOException ioEx) {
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

    private void sendErrorAndComplete(SseEmitter emitter, String code, String message) {
        try {
            emitter.send(SseEmitter.event()
                    .name("error")
                    .data(Map.of("code", code, "message", message), MediaType.APPLICATION_JSON));
            emitter.complete();
        } catch (IOException ignored) {
            emitter.completeWithError(ignored);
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
