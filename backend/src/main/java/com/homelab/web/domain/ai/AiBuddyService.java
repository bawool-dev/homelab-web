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
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;

@Service
public class AiBuddyService {

    private static final Logger log = LoggerFactory.getLogger(AiBuddyService.class);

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
            String answer = llmClient.chatComplete(bundle.systemPrompt(), request.history(), request.message());
            return new AiChatResponse(
                    bundle.buddyId(),
                    bundle.leadLine(),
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

        // Build RAG context synchronously on request thread (fast DB read) before entering async stream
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
                Map<String, Object> metaPayload = Map.of(
                        "buddyId", bundle.buddyId(),
                        "leadLine", bundle.leadLine(),
                        "links", bundle.links(),
                        "model", properties.getModel(),
                        "source", "rag-api"
                );
                emitter.send(SseEmitter.event()
                        .name("meta")
                        .data(metaPayload, MediaType.APPLICATION_JSON));

                llmClient.chatStream(
                        bundle.systemPrompt(),
                        request.history(),
                        request.message(),
                        delta -> {
                            try {
                                emitter.send(SseEmitter.event()
                                        .name("delta")
                                        .data(Map.of("text", delta), MediaType.APPLICATION_JSON));
                            } catch (IOException ioEx) {
                                throw new StreamClientDisconnectedException(ioEx);
                            }
                        }
                );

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

    private static final class StreamClientDisconnectedException extends RuntimeException {
        StreamClientDisconnectedException(Throwable cause) {
            super(cause);
        }
    }
}
