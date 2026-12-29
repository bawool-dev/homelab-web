package com.homelab.web.domain.ai;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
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
import java.util.regex.Pattern;

/**
 * OpenAI 호환 API 클라이언트 (Magnitude :10100/inference/v1 및 Ollama :11434/v1 공용).
 */
@Component
public class OpenAiCompatLlmClient {

    private static final Logger log = LoggerFactory.getLogger(OpenAiCompatLlmClient.class);
    private static final Pattern BOUNDARY_TAG_PATTERN =
            Pattern.compile("(?i)</?(conversation_history|current_question)\\b[^>]*>");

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
        chatStream(systemPrompt, history, userMessage, null, onDelta, cancelHandle);
    }

    public void chatStream(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage,
            Double temperatureOverride,
            Consumer<String> onDelta,
            AtomicReference<Runnable> cancelHandle
    ) {
        chatStream(systemPrompt, history, userMessage, null, temperatureOverride, onDelta, cancelHandle);
    }

    record HistoryWrapConfig(
            String userLabel,
            String assistantLabel,
            int maxTurnChars,
            boolean preserveNewlines
    ) {
        static final HistoryWrapConfig PUBLIC_DEFAULT = new HistoryWrapConfig("방문자", "이전 답변", 320, false);
        static final HistoryWrapConfig LOUIS_PRIVATE = new HistoryWrapConfig("주인님", "루이", 900, true);
    }

    public void chatStream(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage,
            Integer maxTokensOverride,
            Double temperatureOverride,
            Consumer<String> onDelta,
            AtomicReference<Runnable> cancelHandle
    ) {
        chatStream(
                systemPrompt,
                history,
                userMessage,
                maxTokensOverride,
                temperatureOverride,
                HistoryWrapConfig.PUBLIC_DEFAULT,
                onDelta,
                cancelHandle
        );
    }

    public void chatStream(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage,
            Integer maxTokensOverride,
            Double temperatureOverride,
            HistoryWrapConfig historyConfig,
            Consumer<String> onDelta,
            AtomicReference<Runnable> cancelHandle
    ) {
        HttpRequest request = buildStreamRequest(
                systemPrompt,
                history,
                userMessage,
                maxTokensOverride,
                temperatureOverride,
                historyConfig != null ? historyConfig : HistoryWrapConfig.PUBLIC_DEFAULT
        );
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
                    String chunk = node.path("choices").path(0).path("delta").path("content").asString("");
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
        } catch (IOException | JacksonException ex) {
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
            String rawContent = root.path("choices").path(0).path("message").path("content").asString("");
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
        } catch (IOException | JacksonException ex) {
            log.warn("Local LLM completion request failed: {}", ex.getMessage());
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE);
        }
    }

    /**
     * Pass-1 전용 초경량 의도 분류 호출 (stream=false, max_tokens=12, temperature=0.0, 짧은 타임아웃).
     * 분류 실패·타임아웃·취소 시 null을 반환해 호출 측이 안전하게 폴백 버디로 진행할 수 있도록 합니다.
     */
    public String classifyBuddy(
            String classifierSystemPrompt,
            String classifierInput,
            AtomicReference<Runnable> cancelHandle
    ) {
        int classifyTimeoutSeconds = Math.min(properties.getTimeoutSeconds(), 15);
        HttpRequest request = buildCompletionRequest(
                classifierSystemPrompt,
                null,
                classifierInput,
                false,
                12,
                0.0,
                classifyTimeoutSeconds
        );
        if (Thread.currentThread().isInterrupted()) {
            return null;
        }
        CompletableFuture<HttpResponse<String>> future =
                httpClient.sendAsync(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (cancelHandle != null) {
            cancelHandle.set(() -> future.cancel(true));
        }
        try {
            HttpResponse<String> response = future.get();
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.debug("Pass-1 buddy classification non-2xx: status={}", response.statusCode());
                return null;
            }
            JsonNode root = objectMapper.readTree(response.body());
            String rawContent = root.path("choices").path(0).path("message").path("content").asString("");
            ThinkTagStreamFilter filter = new ThinkTagStreamFilter();
            String cleaned = (filter.process(rawContent) + filter.flush()).trim();
            return cleaned.isEmpty() ? null : cleaned;
        } catch (InterruptedException ex) {
            future.cancel(true);
            Thread.currentThread().interrupt();
            return null;
        } catch (ExecutionException | JacksonException | java.util.concurrent.CancellationException ex) {
            log.debug("Pass-1 buddy classification skipped: {}", ex.getMessage());
            return null;
        }
    }

    private HttpRequest buildStreamRequest(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage,
            Integer maxTokensOverride,
            Double temperatureOverride,
            HistoryWrapConfig historyConfig
    ) {
        double effectiveTemp = temperatureOverride != null
                ? Math.max(0.0, Math.min(1.5, temperatureOverride))
                : properties.getTemperature();
        int effectiveMaxTokens = (maxTokensOverride != null && maxTokensOverride > 0)
                ? maxTokensOverride
                : properties.getMaxTokens();
        return buildCompletionRequest(
                systemPrompt,
                history,
                userMessage,
                true,
                effectiveMaxTokens,
                effectiveTemp,
                properties.getTimeoutSeconds(),
                historyConfig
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
        return buildCompletionRequest(
                systemPrompt,
                history,
                userMessage,
                stream,
                maxTokens,
                temperature,
                properties.getTimeoutSeconds(),
                HistoryWrapConfig.PUBLIC_DEFAULT
        );
    }

    private HttpRequest buildCompletionRequest(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage,
            boolean stream,
            int maxTokens,
            double temperature,
            int timeoutSeconds
    ) {
        return buildCompletionRequest(
                systemPrompt,
                history,
                userMessage,
                stream,
                maxTokens,
                temperature,
                timeoutSeconds,
                HistoryWrapConfig.PUBLIC_DEFAULT
        );
    }

    private HttpRequest buildCompletionRequest(
            String systemPrompt,
            List<AiHistoryTurn> history,
            String userMessage,
            boolean stream,
            int maxTokens,
            double temperature,
            int timeoutSeconds,
            HistoryWrapConfig historyConfig
    ) {
        String base = properties.getBaseUrl() != null ? properties.getBaseUrl().trim() : "";
        if (!StringUtils.hasText(base) || (!base.startsWith("http://") && !base.startsWith("https://"))) {
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "로컬 AI 서버 주소(AI_BASE_URL)가 올바르게 설정되지 않았습니다.");
        }
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        final URI endpoint;
        try {
            endpoint = URI.create(base + "/chat/completions");
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "로컬 AI 서버 주소(AI_BASE_URL) 형식이 올바르지 않습니다.");
        }
        if (!StringUtils.hasText(endpoint.getHost())) {
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "로컬 AI 서버 주소(AI_BASE_URL)에 호스트가 지정되지 않았습니다.");
        }

        // 신뢰 경계 분리: role:"system"은 오직 서버 프롬프트(+ 공개 RAG)만 유지하고,
        // 클라이언트 전달 history는 raw role:"assistant" 턴이나 system 메시지에 섞지 않고
        // role:"user" 본문 앞부분의 <conversation_history> 블록으로 격리해
        // (1) 이전 버디 말투·형식 고착과 (2) system 권한 프롬프트 인젝션을 동시에 차단합니다.
        String effectiveUserMessage = wrapUserMessageWithHistory(userMessage, history, historyConfig);

        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemPrompt));
        messages.add(Map.of("role", "user", "content", effectiveUserMessage));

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
                    .timeout(Duration.ofSeconds(Math.max(3, timeoutSeconds)))
                    .header("Content-Type", "application/json")
                    .header("Accept", stream ? "text/event-stream" : "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8));
            if (StringUtils.hasText(properties.getApiKey())) {
                builder.header("Authorization", "Bearer " + properties.getApiKey().trim());
            }
            return builder.build();
        } catch (JacksonException ex) {
            throw new BusinessException(ErrorCode.INTERNAL_SERVER_ERROR, "AI 요청 직렬화에 실패했습니다.");
        }
    }

    private String wrapUserMessageWithHistory(
            String userMessage,
            List<AiHistoryTurn> history,
            HistoryWrapConfig config
    ) {
        String safeUserMessage = sanitizeBoundaryTags(userMessage);
        if (history == null || history.isEmpty()) {
            return safeUserMessage;
        }
        HistoryWrapConfig cfg = config != null ? config : HistoryWrapConfig.PUBLIC_DEFAULT;
        StringBuilder sb = new StringBuilder();
        sb.append("<conversation_history>\n");
        int included = 0;
        for (AiHistoryTurn turn : history) {
            if (turn == null || !StringUtils.hasText(turn.content())) {
                continue;
            }
            String speaker = "user".equalsIgnoreCase(turn.role()) ? cfg.userLabel() : cfg.assistantLabel();
            String sanitized = sanitizeBoundaryTags(turn.content());
            String compact = cfg.preserveNewlines()
                    ? sanitized.replace("\r\n", "\n").replaceAll("\n{3,}", "\n\n").trim()
                    : sanitized.replaceAll("\\s+", " ").trim();
            if (compact.length() > cfg.maxTurnChars()) {
                compact = compact.substring(0, cfg.maxTurnChars()) + "...";
            }
            if (!compact.isEmpty()) {
                sb.append("- ").append(speaker).append(": ").append(compact).append("\n");
                included++;
            }
        }
        if (included == 0) {
            return safeUserMessage;
        }
        sb.append("</conversation_history>\n");
        sb.append("<current_question>\n").append(safeUserMessage).append("\n</current_question>");
        return sb.toString();
    }

    static String sanitizeBoundaryTags(String text) {
        if (text == null || text.isEmpty()) {
            return "";
        }
        String current = text;
        while (true) {
            String next = BOUNDARY_TAG_PATTERN.matcher(current).replaceAll("");
            if (next.equals(current)) {
                return current;
            }
            current = next;
        }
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
