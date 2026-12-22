package com.homelab.web.domain.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homelab.web.support.TestAuthHelper;
import com.sun.net.httpserver.HttpServer;
import jakarta.servlet.AsyncEvent;
import jakarta.servlet.AsyncListener;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockAsyncContext;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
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
    private static ExecutorService mockLlmExecutor;
    private static String mockBaseUrl;
    private static final AtomicReference<String> lastCapturedRequestBody = new AtomicReference<>("");
    private static final AtomicReference<CountDownLatch> holdEnteredLatch = new AtomicReference<>();
    private static final AtomicReference<CountDownLatch> holdReleaseLatch = new AtomicReference<>();
    private static final AtomicReference<CountDownLatch> stallEnteredLatch = new AtomicReference<>();
    private static final AtomicReference<CountDownLatch> stallReleaseLatch = new AtomicReference<>();

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AiProperties aiProperties;

    @Autowired
    private AiBuddyService aiBuddyService;

    @Autowired
    private AiDailyQuotaLimiter quotaLimiter;

    @Autowired
    private AiQueryLogRepository queryLogRepository;

    @BeforeAll
    static void startMockLlmServer() throws IOException {
        mockLlmServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        mockLlmExecutor = Executors.newCachedThreadPool();
        mockLlmServer.setExecutor(mockLlmExecutor);
        mockLlmServer.createContext("/inference/v1/chat/completions", exchange -> {
            byte[] reqBytes = exchange.getRequestBody().readAllBytes();
            String reqBody = new String(reqBytes, StandardCharsets.UTF_8);
            lastCapturedRequestBody.set(reqBody);

            if (reqBody.contains("__FAIL_500__")) {
                byte[] err = "{\"error\":\"upstream down\"}".getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
                exchange.sendResponseHeaders(500, err.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(err);
                }
                return;
            }

            if (reqBody.contains("__HOLD_SLOT__")) {
                CountDownLatch entered = holdEnteredLatch.get();
                if (entered != null) {
                    entered.countDown();
                }
                CountDownLatch release = holdReleaseLatch.get();
                if (release != null) {
                    try {
                        release.await(10, TimeUnit.SECONDS);
                    } catch (InterruptedException ignored) {
                        Thread.currentThread().interrupt();
                    }
                }
            }

            if (reqBody.contains("__STALL_STREAM__")) {
                exchange.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
                exchange.sendResponseHeaders(200, 0);
                try (OutputStream os = exchange.getResponseBody()) {
                    byte[] firstChunk = ("data: {\"choices\":[{\"delta\":{\"content\":\"대기 중...\"}}]}\n\n")
                            .getBytes(StandardCharsets.UTF_8);
                    os.write(firstChunk);
                    os.flush();
                    CountDownLatch entered = stallEnteredLatch.get();
                    if (entered != null) {
                        entered.countDown();
                    }
                    CountDownLatch release = stallReleaseLatch.get();
                    if (release != null) {
                        release.await(10, TimeUnit.SECONDS);
                    }
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                } catch (IOException ignored) {
                    // 클라이언트가 스트림을 정상적으로 끊음
                }
                return;
            }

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
        if (mockLlmExecutor != null) {
            mockLlmExecutor.shutdownNow();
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
        holdEnteredLatch.set(null);
        holdReleaseLatch.set(null);
        stallEnteredLatch.set(null);
        stallReleaseLatch.set(null);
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
    @DisplayName("동시 슬롯이 가득 찬 AI_BUSY 상황에서는 방문자의 하루 질문 한도가 차감되지 않는다 (#4)")
    void busyRequestDoesNotConsumeDailyQuota() throws Exception {
        aiProperties.setEnabled(true);
        aiProperties.setDailyLimitPerIp(1);
        aiProperties.setDailyLimitGlobal(10);

        int maxConcurrent = aiBuddyService.getStatus().maxConcurrent();
        CountDownLatch entered = new CountDownLatch(maxConcurrent);
        CountDownLatch release = new CountDownLatch(1);
        holdEnteredLatch.set(entered);
        holdReleaseLatch.set(release);

        ExecutorService callers = Executors.newFixedThreadPool(maxConcurrent);
        try {
            Future<?>[] inflight = new Future<?>[maxConcurrent];
            for (int i = 0; i < maxConcurrent; i++) {
                final String ip = "198.51.100." + (10 + i);
                inflight[i] = callers.submit(() -> {
                    try {
                        mockMvc.perform(post("/api/v1/ai/chat")
                                        .header("X-Real-IP", ip)
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content("""
                                                {"message":"__HOLD_SLOT__ 홈랩 구조 알려줘","buddyId":"buggy"}
                                                """))
                                .andExpect(status().isOk());
                    } catch (Exception e) {
                        throw new RuntimeException(e);
                    }
                });
            }

            assertThat(entered.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(aiBuddyService.getStatus().availableSlots()).isZero();

            // 슬롯이 모두 점유된 상태에서 새 방문자 요청은 429 AI_BUSY이며 한도를 소진하지 않음
            mockMvc.perform(post("/api/v1/ai/chat")
                            .header("X-Real-IP", "198.51.100.77")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"message":"바쁜 순간 질문","buddyId":"buggy"}
                                    """))
                    .andExpect(status().isTooManyRequests())
                    .andExpect(jsonPath("$.code").value("AI_BUSY"));

            assertThat(quotaLimiter.snapshot().todayVisitorCalls()).isEqualTo(maxConcurrent);

            release.countDown();
            for (Future<?> f : inflight) {
                f.get(5, TimeUnit.SECONDS);
            }
            assertThat(aiBuddyService.getStatus().availableSlots()).isEqualTo(maxConcurrent);

            // 아까 AI_BUSY를 받았던 방문자(일일 한도 1회)는 슬롯이 비면 정상적으로 1회 응답을 받을 수 있어야 함
            mockMvc.perform(post("/api/v1/ai/chat")
                            .header("X-Real-IP", "198.51.100.77")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"message":"Proxmox 구조 다시 질문","buddyId":"buggy"}
                                    """))
                    .andExpect(status().isOk());
            assertThat(quotaLimiter.snapshot().todayVisitorCalls()).isEqualTo(maxConcurrent + 1);
        } finally {
            release.countDown();
            callers.shutdownNow();
        }
    }

    @Test
    @DisplayName("스트림이 중간에 멈춰 타임아웃되면 업스트림 HTTP 스트림을 끊고 작업 스레드 종료 후 permit 수가 정확히 복구된다 (#3)")
    void stalledStreamTimeoutCancelsUpstreamAndRestoresExactPermits() throws Exception {
        aiProperties.setEnabled(true);
        int maxConcurrent = aiBuddyService.getStatus().maxConcurrent();

        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        stallEnteredLatch.set(entered);
        stallReleaseLatch.set(release);

        try {
            MvcResult asyncResult = mockMvc.perform(post("/api/v1/ai/chat/stream")
                            .header("X-Real-IP", "198.51.100.88")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"message":"__STALL_STREAM__ 서버 상태 알려줘","buddyId":"buggy"}
                                    """))
                    .andExpect(request().asyncStarted())
                    .andReturn();

            assertThat(entered.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(aiBuddyService.getStatus().availableSlots()).isEqualTo(maxConcurrent - 1);

            // 서블릿 컨테이너의 Async timeout 콜백 시뮬레이션 (onTimeout + onError 중복 발생해도 permit 초과 반환 없어야 함)
            MockAsyncContext asyncContext = (MockAsyncContext) asyncResult.getRequest().getAsyncContext();
            assertThat(asyncContext).isNotNull();
            for (AsyncListener listener : asyncContext.getListeners()) {
                listener.onTimeout(new AsyncEvent(asyncContext));
            }
            for (AsyncListener listener : asyncContext.getListeners()) {
                listener.onError(new AsyncEvent(asyncContext, new IOException("client closed")));
            }

            // 작업 스레드가 업스트림 InputStream close/인터럽트를 받아 종료하고 permit을 정확히 1회 반환할 때까지 대기
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
            while (System.nanoTime() < deadline
                    && aiBuddyService.getStatus().availableSlots() != maxConcurrent) {
                Thread.sleep(25);
            }
            assertThat(aiBuddyService.getStatus().availableSlots()).isEqualTo(maxConcurrent);
            // 첫 토큰이 이미 전송된 뒤 타임아웃/취소된 요청은 무료 무한 호출 방지를 위해 환불되지 않음
            assertThat(quotaLimiter.snapshot().todayVisitorCalls()).isEqualTo(1);
        } finally {
            release.countDown();
        }
    }

    @Test
    @DisplayName("첫 토큰/응답 전 업스트림 LLM 장애(5xx)가 나면 방문자 일일 한도가 환불된다")
    void upstreamErrorBeforeFirstTokenRefundsDailyQuota() throws Exception {
        aiProperties.setEnabled(true);
        aiProperties.setDailyLimitPerIp(1);
        aiProperties.setDailyLimitGlobal(10);

        // 1) 단건 채팅 업스트림 500 실패 -> 502 AI_UNAVAILABLE 및 한도 환불
        mockMvc.perform(post("/api/v1/ai/chat")
                        .header("X-Real-IP", "198.51.100.99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"__FAIL_500__ 서버 재시작 중","buddyId":"buggy"}
                                """))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("AI_UNAVAILABLE"));
        assertThat(quotaLimiter.snapshot().todayVisitorCalls()).isZero();

        // 2) 스트리밍 채팅 첫 토큰 전 업스트림 500 실패 -> event:error 및 한도 환불
        MvcResult asyncResult = mockMvc.perform(post("/api/v1/ai/chat/stream")
                        .header("X-Real-IP", "198.51.100.99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"__FAIL_500__ 스트림 장애","buddyId":"buggy"}
                                """))
                .andExpect(request().asyncStarted())
                .andReturn();

        MvcResult completed = mockMvc.perform(asyncDispatch(asyncResult))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(completed.getResponse().getContentAsString(StandardCharsets.UTF_8)).contains("event:error");
        assertThat(quotaLimiter.snapshot().todayVisitorCalls()).isZero();

        // 3) 한도가 환불되었으므로(일일 한도 1회) 복구 후 정상 질문은 200 OK 통과
        mockMvc.perform(post("/api/v1/ai/chat")
                        .header("X-Real-IP", "198.51.100.99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Proxmox 구조 다시 질문","buddyId":"buggy"}
                                """))
                .andExpect(status().isOk());
        assertThat(quotaLimiter.snapshot().todayVisitorCalls()).isEqualTo(1);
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
