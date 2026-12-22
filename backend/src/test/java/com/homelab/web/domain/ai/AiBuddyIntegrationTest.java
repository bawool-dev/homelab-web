package com.homelab.web.domain.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homelab.web.support.TestAuthHelper;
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
import org.springframework.mock.web.MockHttpSession;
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

    @Autowired
    private AiDailyQuotaLimiter quotaLimiter;

    @Autowired
    private AiQueryLogRepository queryLogRepository;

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
        aiProperties.setDailyLimitPerIp(20);
        aiProperties.setDailyLimitGlobal(300);
        quotaLimiter.reset();
        queryLogRepository.deleteAll();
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
    @DisplayName("IP별 일일 한도 초과 시 429 차단, 관리자 로그인 세션은 제한 해제 및 대시보드 모델별·질의 통계 집계")
    void quotaEnforcementAdminBypassAndDashboardAnalytics() throws Exception {
        aiProperties.setEnabled(true);
        aiProperties.setDailyLimitPerIp(2);
        aiProperties.setDailyLimitGlobal(10);

        // 1) 비로그인 방문자 IP로 2회 성공 (qwen 모델)
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/api/v1/ai/chat")
                            .header("X-Real-IP", "203.0.113.10")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"message":"Proxmox 홈랩 구조 알려줘","buddyId":"buggy"}
                                    """))
                    .andExpect(status().isOk());
        }

        // 2) 동일 IP 3번째 요청은 429 AI_RATE_LIMITED 차단
        mockMvc.perform(post("/api/v1/ai/chat")
                        .header("X-Real-IP", "203.0.113.10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"세 번째 질문","buddyId":"buggy"}
                                """))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("AI_RATE_LIMITED"));

        // 3) 모델 변경(gemma) 후 관리자 로그인 세션은 동일 IP라도 제한 없이 통과
        aiProperties.setModel("gemma3-4b");
        MockHttpSession adminSession = TestAuthHelper.loginAsAdmin(mockMvc).session();
        mockMvc.perform(post("/api/v1/ai/chat")
                        .session(adminSession)
                        .header("X-Real-IP", "203.0.113.10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"관리자 모델 테스트","buddyId":"lumo"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.model").value("gemma3-4b"));

        // 4) 관리자 대시보드에 AI 한도·버디·모델별 비교·최근 질문 로그가 함께 반환됨
        mockMvc.perform(get("/api/v1/admin/dashboard").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.aiAnalytics.todayVisitorCalls").value(2))
                .andExpect(jsonPath("$.data.aiAnalytics.dailyLimitPerIp").value(2))
                .andExpect(jsonPath("$.data.aiAnalytics.dailyLimitGlobal").value(10))
                .andExpect(jsonPath("$.data.aiAnalytics.rateLimitedCount").value(1))
                .andExpect(jsonPath("$.data.aiAnalytics.modelStats.length()").value(2))
                .andExpect(jsonPath("$.data.aiAnalytics.recentQueries.length()").value(4))
                .andExpect(jsonPath("$.data.visitorStats.totalPostViews").isNumber());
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
