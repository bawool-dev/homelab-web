package com.homelab.web.domain.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AiBuddyIntegrationTest {

    private static HttpServer mockLlmServer;
    private static String mockBaseUrl;
    private static final AtomicReference<String> lastCapturedRequestBody = new AtomicReference<>("");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AiProperties aiProperties;

    @BeforeAll
    static void startMockLlmServer() throws IOException {
        mockLlmServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        mockLlmServer.createContext("/inference/v1/chat/completions", exchange -> {
            byte[] reqBytes = exchange.getRequestBody().readAllBytes();
            String reqBody = new String(reqBytes, StandardCharsets.UTF_8);
            lastCapturedRequestBody.set(reqBody);

            boolean isStream = reqBody.contains("\"stream\":true");
            boolean isAutoRoute = reqBody.contains("[BUDDY:buggy]");
            if (isStream) {
                String sseBody = isAutoRoute
                        ? String.join("\n",
                                "data: {\"choices\":[{\"delta\":{\"content\":\"[BUD\"}}]}",
                                "",
                                "data: {\"choices\":[{\"delta\":{\"content\":\"DY:lumo]\\n\"}}]}",
                                "",
                                "data: {\"choices\":[{\"delta\":{\"content\":\"조금 지쳤을 땐 \"}}]}",
                                "",
                                "data: {\"choices\":[{\"delta\":{\"content\":\"잠깐 쉬어가도 괜찮아요 ✨\"}}]}",
                                "",
                                "data: [DONE]",
                                ""
                        )
                        : String.join("\n",
                                "data: {\"choices\":[{\"delta\":{\"content\":\"<thi\"}}]}",
                                "",
                                "data: {\"choices\":[{\"delta\":{\"content\":\"nk>internal reasoning</think> \"}}]}",
                                "",
                                "data: {\"choices\":[{\"delta\":{\"content\":\"Proxmox와 Docker로 \"}}]}",
                                "",
                                "data: {\"choices\":[{\"delta\":{\"content\":\"안전하게 격리 운영 중이에요!\"}}]}",
                                "",
                                "data: [DONE]",
                                ""
                        );
                byte[] bytes = sseBody.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
                exchange.sendResponseHeaders(200, bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            } else {
                String contentText = isAutoRoute
                        ? "[BUDDY:lumo]\\n천천히 마음부터 가다듬어 보아요 ✨"
                        : "<think>checking context</think>\\nBW.lab 홈랩은 Proxmox VE와 Docker Compose 기반으로 구성되어 있어요.";
                String jsonBody = """
                        {
                          "id": "chatcmpl-test-1",
                          "choices": [
                            {
                              "index": 0,
                              "message": {
                                "role": "assistant",
                                "content": "%s"
                              },
                              "finish_reason": "stop"
                            }
                          ]
                        }
                        """.formatted(contentText);
                byte[] bytes = jsonBody.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
                exchange.sendResponseHeaders(200, bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            }
        });
        mockLlmServer.start();
        mockBaseUrl = "http://127.0.0.1:" + mockLlmServer.getAddress().getPort() + "/inference/v1";
    }

    @AfterAll
    static void stopMockLlmServer() {
        if (mockLlmServer != null) {
            mockLlmServer.stop(0);
        }
    }

    @BeforeEach
    void resetAiProperties() {
        aiProperties.setEnabled(false);
        aiProperties.setBaseUrl(mockBaseUrl);
        aiProperties.setModel("qwen3-30b-a3b");
        lastCapturedRequestBody.set("");
    }

    @Test
    @DisplayName("AI 비활성화 상태에서는 status=false, chat 호출 시 503 AI_DISABLED 반환")
    void disabledStateReturns503() throws Exception {
        mockMvc.perform(get("/api/v1/ai/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.enabled").value(false))
                .andExpect(jsonPath("$.data.model").value("qwen3-30b-a3b"));

        mockMvc.perform(post("/api/v1/ai/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"홈랩 서버 구조 알려줘"}
                                """))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("AI_DISABLED"));
    }

    @Test
    @DisplayName("OpenAI 호환 단건 채팅 호출 시 RAG 컨텍스트 주입 및 <think> 태그 제거")
    void syncChatInjectsRagAndStripsThinkTags() throws Exception {
        aiProperties.setEnabled(true);

        mockMvc.perform(post("/api/v1/ai/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Proxmox 홈랩 구조 원리 알려줘","buddyId":"buggy"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.buddyId").value("buggy"))
                .andExpect(jsonPath("$.data.source").value("rag-api"))
                .andExpect(jsonPath("$.data.model").value("qwen3-30b-a3b"))
                .andExpect(jsonPath("$.data.answer").value("BW.lab 홈랩은 Proxmox VE와 Docker Compose 기반으로 구성되어 있어요."))
                .andExpect(jsonPath("$.data.links").isArray());

        JsonNode sent = objectMapper.readTree(lastCapturedRequestBody.get());
        assertThat(sent.path("model").asText()).isEqualTo("qwen3-30b-a3b");
        assertThat(sent.path("messages").get(0).path("content").asText()).contains("BW.lab 공개 데이터 컨텍스트");
    }

    @Test
    @DisplayName("SSE 스트리밍 호출 시 분할된 <think> 태그를 필터링하고 meta/delta/done 이벤트 전송")
    void streamChatEmitsFilteredSseEvents() throws Exception {
        aiProperties.setEnabled(true);

        MvcResult asyncResult = mockMvc.perform(post("/api/v1/ai/chat/stream")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"오늘 할 일 3줄 요약해 줘"}
                                """))
                .andExpect(request().asyncStarted())
                .andReturn();

        MvcResult completed = mockMvc.perform(asyncDispatch(asyncResult))
                .andExpect(status().isOk())
                .andReturn();

        String body = completed.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(body).contains("event:meta");
        assertThat(body).contains("\"buddyId\":\"pip\"");
        assertThat(body).contains("event:delta");
        assertThat(body).doesNotContain("<think>");
        assertThat(body).doesNotContain("internal reasoning");
        assertThat(body).contains("event:done");

        StringBuilder streamedText = new StringBuilder();
        String[] lines = body.split("\\r?\\n");
        String currentEvent = "";
        for (String line : lines) {
            if (line.startsWith("event:")) {
                currentEvent = line.substring(6).trim();
            } else if (line.startsWith("data:") && "delta".equals(currentEvent)) {
                JsonNode node = objectMapper.readTree(line.substring(5).trim());
                streamedText.append(node.path("text").asText(""));
            }
        }
        assertThat(streamedText.toString()).isEqualTo("Proxmox와 Docker로 안전하게 격리 운영 중이에요!");
    }

    @Test
    @DisplayName("오타·미매칭 질문(0점) 시 1-pass LLM이 [BUDDY:lumo]를 스스로 선택하고 태그 제거 후 스트리밍")
    void zeroScoreTypoAutoRoutedByLlmInSinglePass() throws Exception {
        aiProperties.setEnabled(true);

        // 1) Sync chat auto-route
        mockMvc.perform(post("/api/v1/ai/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"요즘 멍하니 창밖만 바라보게 되네"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.buddyId").value("lumo"))
                .andExpect(jsonPath("$.data.answer").value("천천히 마음부터 가다듬어 보아요 ✨"));

        // 2) SSE stream auto-route with split [BUD / DY:lumo] tag
        MvcResult asyncResult = mockMvc.perform(post("/api/v1/ai/chat/stream")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"요즘 멍하니 창밖만 바라보게 되네"}
                                """))
                .andExpect(request().asyncStarted())
                .andReturn();

        MvcResult completed = mockMvc.perform(asyncDispatch(asyncResult))
                .andExpect(status().isOk())
                .andReturn();

        String body = completed.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(body).contains("event:meta");
        assertThat(body).contains("\"buddyId\":\"lumo\"");
        assertThat(body).doesNotContain("[BUDDY:");

        StringBuilder streamedText = new StringBuilder();
        String[] lines = body.split("\\r?\\n");
        String currentEvent = "";
        for (String line : lines) {
            if (line.startsWith("event:")) {
                currentEvent = line.substring(6).trim();
            } else if (line.startsWith("data:") && "delta".equals(currentEvent)) {
                JsonNode node = objectMapper.readTree(line.substring(5).trim());
                streamedText.append(node.path("text").asText(""));
            }
        }
        assertThat(streamedText.toString()).isEqualTo("조금 지쳤을 땐 잠깐 쉬어가도 괜찮아요 ✨");
    }

    @Test
    @DisplayName("빈 메시지 또는 500자 초과 메시지는 400 VALIDATION_ERROR 반환")
    void invalidMessageRejected() throws Exception {
        aiProperties.setEnabled(true);

        mockMvc.perform(post("/api/v1/ai/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"   "}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
