package com.homelab.web.domain.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homelab.web.domain.ai.dto.AiChatRequest.AiHistoryTurn;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Consumer;

/**
 * OpenAI 호환 API 클라이언트 (Magnitude :10100/inference/v1 및 Ollama :11434/v1 공용).
 */
@Component
public class OpenAiCompatLlmClient {

    private static final Logger log = LoggerFactory.getLogger(OpenAiCompatLlmClient.class);

    private final AiProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public OpenAiCompatLlmClient(AiProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public void chatStream(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage,
            Consumer<String> onDelta,
            AtomicReference<Runnable> cancelHandle
    ) {
        HttpRequest request = buildStreamRequest(systemPrompt, history, userMessage);
        if (Thread.currentThread().isInterrupted()) {
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "AI 스트리밍이 취소되었습니다.");
        }
        CompletableFuture<HttpResponse<InputStream>> future =
                httpClient.sendAsync(request, HttpResponse.BodyHandlers.ofInputStream());
        AtomicReference<InputStream> activeStream = new AtomicReference<>();
        AtomicBoolean aborted = new AtomicBoolean(false);

        if (cancelHandle != null) {
            cancelHandle.set(() -> {
                aborted.set(true);
                future.cancel(true);
                InputStream is = activeStream.getAndSet(null);
                if (is != null) {
                    try {
                        is.close();
                    } catch (IOException ignored) {
                    }
                }
            });
        }

        try {
            HttpResponse<InputStream> response = future.get();
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                try (InputStream ignored = response.body()) {
                    log.warn("Local LLM stream non-2xx response: status={}", response.statusCode());
                }
                throw new BusinessException(ErrorCode.AI_UNAVAILABLE);
            }

            InputStream bodyStream = response.body();
            activeStream.set(bodyStream);
            if (aborted.get() || Thread.currentThread().isInterrupted()) {
                InputStream is = activeStream.getAndSet(null);
                if (is != null) {
                    try {
                        is.close();
                    } catch (IOException ignored) {
                    }
                }
                throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "AI 스트리밍이 취소되었습니다.");
            }
            ThinkTagStreamFilter filter = new ThinkTagStreamFilter();
            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(bodyStream, StandardCharsets.UTF_8))) {
                String line;
                while (!aborted.get() && !Thread.currentThread().isInterrupted() && (line = reader.readLine()) != null) {
                    if (!line.startsWith("data:")) {
                        continue;
                    }
                    String payload = line.substring(5).trim();
                    if (payload.isEmpty() || "[DONE]".equals(payload)) {
                        if ("[DONE]".equals(payload)) {
                            break;
                        }
                        continue;
                    }
                    JsonNode node = objectMapper.readTree(payload);
                    String chunk = node.path("choices").path(0).path("delta").path("content").asText("");
                    if (!chunk.isEmpty()) {
                        String safeChunk = filter.process(chunk);
                        if (!safeChunk.isEmpty()) {
                            onDelta.accept(safeChunk);
                        }
                    }
                }
            } finally {
                activeStream.set(null);
            }
            if (aborted.get() || Thread.currentThread().isInterrupted()) {
                throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "AI 스트리밍이 중단되었습니다.");
            }
            String remaining = filter.flush();
            if (!remaining.isEmpty()) {
                onDelta.accept(remaining);
            }
        } catch (BusinessException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            future.cancel(true);
            Thread.currentThread().interrupt();
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "AI 스트리밍이 중단되었습니다.");
        } catch (ExecutionException ex) {
            log.warn("Local LLM stream request failed: {}", ex.getCause() != null ? ex.getCause().getMessage() : ex.getMessage());
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE);
        } catch (IOException ex) {
            log.warn("Local LLM stream failed: {}", ex.getMessage());
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE);
        } catch (java.util.concurrent.CancellationException ex) {
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "AI 스트리밍이 취소되었습니다.");
        }
    }

    public String chatComplete(
            String systemPrompt,
            String userMessage,
            int maxTokensOverride,
            double temperatureOverride
    ) {
        HttpRequest request = buildCompletionRequest(
                systemPrompt,
                null,
                userMessage,
                false,
                maxTokensOverride > 0 ? maxTokensOverride : properties.getMaxTokens(),
                temperatureOverride
        );
        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Local LLM completion non-2xx response: status={}", response.statusCode());
                throw new BusinessException(ErrorCode.AI_UNAVAILABLE);
            }
            JsonNode root = objectMapper.readTree(response.body());
            String rawContent = root.path("choices").path(0).path("message").path("content").asText("");
            ThinkTagStreamFilter filter = new ThinkTagStreamFilter();
            String cleaned = (filter.process(rawContent) + filter.flush()).trim();
            if (cleaned.isEmpty()) {
                throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "AI 응답을 생성하지 못했습니다.");
            }
            return cleaned;
        } catch (BusinessException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "AI 요청이 중단되었습니다.");
        } catch (IOException ex) {
            log.warn("Local LLM completion request failed: {}", ex.getMessage());
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE);
        }
    }

    private HttpRequest buildStreamRequest(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage
    ) {
        return buildCompletionRequest(
                systemPrompt,
                history,
                userMessage,
                true,
                properties.getMaxTokens(),
                properties.getTemperature()
        );
    }

    private HttpRequest buildCompletionRequest(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage,
            boolean stream,
            int maxTokens,
            double temperature
    ) {
        String base = properties.getBaseUrl().trim();
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        URI endpoint = URI.create(base + "/chat/completions");

        // 이전 대화 이력을 raw role:"assistant" 메시지로 직접 주입하면
        // (1) 이전 버디의 말투·형식([BUDDY:...] 부재)에 LLM이 고착되어 주제가 바뀌어도 같은 버디로 응답하거나
        // (2) 클라이언트가 임의 assistant 이력을 주입하는 프롬프트 인젝션 여지가 생깁니다.
        // 따라서 최근 대화는 시스템 프롬프트 하단의 읽기 전용 참고 맥락 블록으로만 전달합니다.
        String effectiveSystemPrompt = appendConversationContext(systemPrompt, history);

        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", effectiveSystemPrompt));
        messages.add(Map.of("role", "user", "content", userMessage));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", properties.getModel());
        body.put("messages", messages);
        body.put("max_tokens", maxTokens);
        body.put("temperature", temperature);
        if (StringUtils.hasText(properties.getReasoningEffort())) {
            body.put("reasoning_effort", properties.getReasoningEffort().trim());
        }
        body.put("stream", stream);

        try {
            String json = objectMapper.writeValueAsString(body);
            HttpRequest.Builder builder = HttpRequest.newBuilder(endpoint)
                    .timeout(Duration.ofSeconds(properties.getTimeoutSeconds()))
                    .header("Content-Type", "application/json")
                    .header("Accept", stream ? "text/event-stream" : "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8));
            if (StringUtils.hasText(properties.getApiKey())) {
                builder.header("Authorization", "Bearer " + properties.getApiKey().trim());
            }
            return builder.build();
        } catch (IOException ex) {
            throw new BusinessException(ErrorCode.INTERNAL_SERVER_ERROR, "AI 요청 직렬화에 실패했습니다.");
        }
    }

    private String appendConversationContext(String systemPrompt, List<AiHistoryTurn> history) {
        if (history == null || history.isEmpty()) {
            return systemPrompt;
        }
        StringBuilder sb = new StringBuilder(systemPrompt);
        sb.append("\n\n=== 최근 대화 맥락 (참고용 — 앞 내용을 이어 묻는 후속 질문이면 맥락을 자연스럽게 잇고, 주제가 바뀌면 새 버디와 관점으로 답변하세요) ===\n");
        int included = 0;
        for (AiHistoryTurn turn : history) {
            if (turn == null || !StringUtils.hasText(turn.content())) {
                continue;
            }
            String speaker = "user".equalsIgnoreCase(turn.role()) ? "방문자" : "이전 답변";
            String compact = turn.content().replaceAll("\\s+", " ").trim();
            if (compact.length() > 320) {
                compact = compact.substring(0, 320) + "...";
            }
            sb.append("- ").append(speaker).append(": ").append(compact).append("\n");
            included++;
        }
        return included > 0 ? sb.toString().stripTrailing() : systemPrompt;
    }

    /**
     * Qwen3 등의 모델이 스트리밍 초반에 <think>...</think> 내부 추론을 보낼 경우 화면에 노출되지 않도록 필터링합니다.
     */
    static final class ThinkTagStreamFilter {
        private static final String OPEN_TAG = "<think>";
        private static final String CLOSE_TAG = "</think>";

        private final StringBuilder buffer = new StringBuilder();
        private boolean insideThink = false;

        String process(String chunk) {
            buffer.append(chunk);
            StringBuilder out = new StringBuilder();

            while (!buffer.isEmpty()) {
                if (insideThink) {
                    int closeIdx = buffer.indexOf(CLOSE_TAG);
                    if (closeIdx >= 0) {
                        buffer.delete(0, closeIdx + CLOSE_TAG.length());
                        insideThink = false;
                        // Strip leading whitespace right after </think>
                        while (!buffer.isEmpty() && Character.isWhitespace(buffer.charAt(0))) {
                            buffer.deleteCharAt(0);
                        }
                    } else {
                        int keep = Math.min(buffer.length(), CLOSE_TAG.length() - 1);
                        if (buffer.length() > keep) {
                            buffer.delete(0, buffer.length() - keep);
                        }
                        break;
                    }
                } else {
                    int openIdx = buffer.indexOf(OPEN_TAG);
                    if (openIdx >= 0) {
                        if (openIdx > 0) {
                            out.append(buffer, 0, openIdx);
                        }
                        buffer.delete(0, openIdx + OPEN_TAG.length());
                        insideThink = true;
                    } else {
                        int safeLen = buffer.length() - (OPEN_TAG.length() - 1);
                        if (safeLen > 0) {
                            out.append(buffer, 0, safeLen);
                            buffer.delete(0, safeLen);
                        }
                        break;
                    }
                }
            }
            return out.toString();
        }

        String flush() {
            if (insideThink || buffer.isEmpty()) {
                buffer.setLength(0);
                return "";
            }
            String rem = buffer.toString();
            buffer.setLength(0);
            return rem;
        }
    }
}
