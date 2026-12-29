package com.homelab.web.domain.ai;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.homelab.web.domain.ai.dto.AdminAiDtos.CaptureRequest;
import com.homelab.web.domain.ai.dto.AdminAiDtos.CaptureResponse;
import com.homelab.web.domain.ai.dto.AdminAiDtos.LouisChatRequest;
import com.homelab.web.domain.ai.dto.AdminAiDtos.PostDraftRequest;
import com.homelab.web.domain.ai.dto.AdminAiDtos.PostDraftResponse;
import com.homelab.web.domain.ai.dto.AdminAiDtos.SuggestedSchedule;
import com.homelab.web.domain.ai.dto.AdminAiDtos.SuggestedTodo;
import com.homelab.web.domain.ai.dto.AdminAiDtos.WeeklyReviewResponse;
import com.homelab.web.domain.ai.dto.AiChatRequest.AiHistoryTurn;
import com.homelab.web.domain.personal.Diary;
import com.homelab.web.domain.personal.DiaryRepository;
import com.homelab.web.domain.personal.Schedule;
import com.homelab.web.domain.personal.ScheduleRepository;
import com.homelab.web.domain.personal.Todo;
import com.homelab.web.domain.personal.TodoRepository;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.time.format.DateTimeParseException;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Future;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 관리자 전용 Private Local AI 비서 서비스.
 * - 인증된 관리자(/api/v1/admin/ai/**)에서만 호출되며, 집 서버 로컬 LLM으로만 추론해 비공개 데이터가 외부로 나가지 않습니다.
 * - 공개 RAG(HomelabRagContextBuilder)와는 완전히 분리되어 있습니다.
 */
@Service
public class AdminAiAssistantService {

    private static final Logger log = LoggerFactory.getLogger(AdminAiAssistantService.class);
    private static final long HEARTBEAT_INTERVAL_SECONDS = 5L;
    private static final int LOUIS_CHAT_MIN_MAX_TOKENS = 1200;
    private static final Set<String> VALID_PRIORITIES = Set.of("HIGH", "MEDIUM", "LOW");
    private static final Pattern JSON_FENCE_PATTERN = Pattern.compile("```(?:json)?\\s*(\\{[\\s\\S]*?})\\s*```", Pattern.CASE_INSENSITIVE);

    private final AiProperties properties;
    private final OpenAiCompatLlmClient llmClient;
    private final AiBuddyService aiBuddyService;
    private final DiaryRepository diaryRepository;
    private final ScheduleRepository scheduleRepository;
    private final TodoRepository todoRepository;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public AdminAiAssistantService(
            AiProperties properties,
            OpenAiCompatLlmClient llmClient,
            AiBuddyService aiBuddyService,
            DiaryRepository diaryRepository,
            ScheduleRepository scheduleRepository,
            TodoRepository todoRepository,
            ObjectMapper objectMapper,
            Clock clock
    ) {
        this.properties = properties;
        this.llmClient = llmClient;
        this.aiBuddyService = aiBuddyService;
        this.diaryRepository = diaryRepository;
        this.scheduleRepository = scheduleRepository;
        this.todoRepository = todoRepository;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public CaptureResponse parseCapture(CaptureRequest request) {
        ensureEnabled();
        LocalDate today = LocalDate.now(clock);
        String dayOfWeek = today.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.KOREAN);

        String systemPrompt = """
                당신은 관리자 전용 포메라니안 AI 비서 '루이'이자 한국어 개인 일정·할 일(TODO) 추출기입니다.
                오늘 날짜는 %s (%s), 시간대는 Asia/Seoul(KST)입니다.
                사용자의 자연어 메모에서 일정(schedules)과 할 일(todos)을 추출해 반드시 순수 JSON 객체 하나만 출력하세요. 마크다운 설명 문장은 붙이지 마세요.

                규칙:
                1. 특정 시간/날짜의 약속·회의·방문은 schedules 배열에 넣으세요.
                   - startAt, endAt 형식: "YYYY-MM-DDTHH:mm:ss" (종료 시간이 없으면 시작+1시간, 종일이면 00:00:00~23:59:59, allDay: true)
                2. 해야 할 작업·마감 업무는 todos 배열에 넣으세요.
                   - dueDate 형식: "YYYY-MM-DD" 또는 null
                   - priority: "HIGH" | "MEDIUM" | "LOW" (긴급/마감 임박은 HIGH, 기본 MEDIUM)
                3. 입력에 없는 항목은 지어내지 마세요.
                4. note 필드는 루이 말투로 한 줄만 작성하세요:
                   - 사용자를 '형' 또는 '형아'라고 부르는 친근한 반말('주인님' 호칭 금지), 사람 엄청 좋아하고 살짝 찡찡대는 애교, 먹을 거/간식을 자연스럽게 언급 (예: "형아, 일정 1개랑 할 일 2개 싹 정리해 놨어! 나 잘했지? 이 정도면 간식 하나 줘야 돼~ 🦴")

                출력 JSON 스키마:
                {
                  "schedules": [
                    {"title": "치과 예약", "startAt": "2026-12-24T15:00:00", "endAt": "2026-12-24T16:00:00", "allDay": false, "memo": null}
                  ],
                  "todos": [
                    {"title": "이력서 1차 수정", "dueDate": "2026-12-25", "priority": "HIGH"}
                  ],
                  "note": "루이의 친근한 반말 한 줄 요약 코멘트"
                }
                """.formatted(today, dayOfWeek);

        String raw = callWithSlot(systemPrompt, request.text().trim(), 700, 0.15);
        return parseCaptureJson(raw, today);
    }

    // LLM HTTP 추론 대기 중 DB 커넥션을 점유하지 않도록 메서드 레벨 @Transactional을 두지 않음
    public WeeklyReviewResponse generateWeeklyReview(Integer daysParam) {
        ensureEnabled();
        int days = (daysParam == null) ? 7 : Math.min(30, Math.max(3, daysParam));
        LocalDate today = LocalDate.now(clock);
        LocalDate fromDate = today.minusDays(days - 1L);

        List<Diary> diaries = diaryRepository.search(fromDate, today, null);
        List<Schedule> schedules = scheduleRepository.findOverlapping(
                fromDate.atStartOfDay(),
                today.plusDays(1).atStartOfDay()
        );
        List<Todo> allTodos = todoRepository.findFiltered(null);

        List<Todo> completedRecent = allTodos.stream()
                .filter(t -> t.isDone() && t.getDoneAt() != null && !t.getDoneAt().toLocalDate().isBefore(fromDate))
                .toList();
        List<Todo> allOpenTodos = allTodos.stream()
                .filter(t -> !t.isDone())
                .toList();
        List<Todo> openTodosForPrompt = allOpenTodos.stream()
                .limit(15)
                .toList();

        StringBuilder context = new StringBuilder();
        context.append("회고 기간: ").append(fromDate).append(" ~ ").append(today).append(" (").append(days).append("일간)\n\n");

        context.append("[다이어리 기록 (").append(diaries.size()).append("건)]\n");
        if (diaries.isEmpty()) {
            context.append("- 기록 없음\n");
        } else {
            for (Diary d : diaries.stream().limit(10).toList()) {
                context.append("- ").append(d.getEntryDate());
                if (StringUtils.hasText(d.getMood())) context.append(" [").append(d.getMood()).append("]");
                context.append(" ").append(d.getTitle()).append(": ").append(clip(d.getContent(), 260)).append("\n");
            }
        }

        context.append("\n[완료한 할 일 (").append(completedRecent.size()).append("건)]\n");
        if (completedRecent.isEmpty()) {
            context.append("- 없음\n");
        } else {
            for (Todo t : completedRecent.stream().limit(15).toList()) {
                context.append("- [완료] ").append(t.getTitle()).append(" (우선순위 ").append(t.getPriority()).append(")\n");
            }
        }

        context.append("\n[남은 미완료 할 일 (전체 ").append(allOpenTodos.size()).append("건)]\n");
        if (openTodosForPrompt.isEmpty()) {
            context.append("- 없음\n");
        } else {
            for (Todo t : openTodosForPrompt) {
                context.append("- [미완료] ").append(t.getTitle());
                if (t.getDueDate() != null) context.append(" (마감 ").append(t.getDueDate()).append(")");
                context.append(" [").append(t.getPriority()).append("]\n");
            }
        }

        context.append("\n[주요 일정 (").append(schedules.size()).append("건)]\n");
        if (schedules.isEmpty()) {
            context.append("- 없음\n");
        } else {
            for (Schedule s : schedules.stream().limit(12).toList()) {
                context.append("- ").append(s.getStartAt().toLocalDate()).append(" ").append(s.getTitle()).append("\n");
            }
        }

        String systemPrompt = """
                당신은 개발자의 개인 주간 회고 작성을 돕는 관리자 전용 포메라니안 AI 비서 '루이'입니다.
                성격과 말투:
                - 사용자를 '형' 또는 '형아'라고 부르며 친근한 한국어 반말을 사용합니다. ('주인님' 호칭 금지)
                - 사람 옆에 붙어 있는 걸 엄청 좋아하고, 살짝 찡찡대는 귀여운 애교와 먹을 거(간식·고구마·닭가슴살 등)를 좋아하는 매력이 있습니다.
                - 단, 회고 내용은 실용적이고 깔끔하게 정리하며 과장 없이 기록에 있는 사실만 바탕으로 작성하세요. 기록에 없는 성과나 일정은 절대 지어내지 마세요.

                아래 제공된 비공개 개인 기록만 근거로 한국어 마크다운 주간 회고 초안을 작성하세요.
                출력 구조:
                ## 1. 이번 기간 한 줄 요약
                ## 2. 주요 완료 사항 및 성과
                ## 3. 아쉬웠던 점 · 리스크
                ## 4. 다음 주 우선순위 Top 3
                마지막 줄에 루이의 짧은 애교/간식 응원 한 줄을 덧붙여 주세요.
                """;

        String markdown = callWithSlot(systemPrompt, context.toString(), 900, 0.3);
        return new WeeklyReviewResponse(
                fromDate,
                today,
                diaries.size(),
                completedRecent.size(),
                allOpenTodos.size(),
                schedules.size(),
                markdown,
                properties.getModel()
        );
    }

    public PostDraftResponse generatePostDraft(PostDraftRequest request) {
        ensureEnabled();
        String systemPrompt = """
                당신은 시니어 백엔드·인프라 엔지니어의 기술 블로그(IT Lab) 트러블슈팅 글 초안을 정리하는 로컬 AI 비서입니다.
                사용자가 준 주제와 메모만을 바탕으로 근거 있는 한국어 마크다운 초안을 작성하세요.
                메모에 없는 수치·버전·명령어 결과는 지어내지 말고, 보완이 필요한 부분은 `[직접 보완: ...]`으로 표시하세요.

                반드시 아래 형식으로 출력하세요:
                TITLE: <명확하고 구체적인 글 제목 1줄>
                SUMMARY: <핵심 문제와 해결책을 담은 1~2문장 요약>
                ---
                ## 1. 문제 상황
                ## 2. 원인 분석
                ## 3. 해결 과정
                ## 4. 재발 방지 및 배운 점
                """;

        String userPrompt = "주제: " + request.topic().trim() + "\n\n핵심 메모:\n" + request.notes().trim();
        String raw = callWithSlot(systemPrompt, userPrompt, 1100, 0.35);
        return parsePostDraft(raw, request.topic().trim());
    }

    /**
     * 관리자 전용 루이(Louis) 자유 대화 SSE 스트리밍.
     * - 공개 3버디(RAG 전용)와 달리 일반 지식·코딩·디버깅·번역·일상 대화까지 자유롭게 답변합니다.
     * - includePersonalContext=true일 때만 최근 비공개 다이어리·일정·TODO 요약을 선택적으로 참고합니다.
     * - 공개 ai_query_log에는 기록하지 않아 관리자 비공개 대화가 완전히 격리됩니다.
     */
    public SseEmitter streamLouisChat(LouisChatRequest request) {
        ensureEnabled();
        if (!aiBuddyService.tryAcquireSlot()) {
            throw new BusinessException(ErrorCode.AI_BUSY);
        }

        boolean includePersonal = Boolean.TRUE.equals(request.includePersonalContext());
        final String systemPrompt;
        try {
            systemPrompt = buildLouisChatSystemPrompt(includePersonal);
        } catch (RuntimeException ex) {
            aiBuddyService.releaseSlot();
            throw ex;
        }

        long emitterTimeoutMs = (properties.getTimeoutSeconds() + 25L) * 1000L;
        SseEmitter emitter = new SseEmitter(emitterTimeoutMs);
        // 요청 스레드에서 ResponseBodyEmitter 초기화 시 응답 헤더(Content-Type + 보안 헤더)를 동기 커밋해
        // 워커 가상 스레드와 필터 체인 종료 시점 간 HttpServletResponse 헤더 동시 수정 레이스를 방지합니다.
        try {
            emitter.send(SseEmitter.event().comment("open"));
        } catch (IOException | IllegalStateException ignored) {
            // initialize() 이전의 조기 send는 내부 큐에 버퍼링됩니다.
        }
        Object emitterLock = new Object();
        AtomicReference<Runnable> upstreamCancel = new AtomicReference<>();
        AtomicReference<ScheduledFuture<?>> heartbeatRef = new AtomicReference<>();
        AtomicReference<Future<?>> workerTaskRef = new AtomicReference<>();
        AtomicBoolean cancelled = new AtomicBoolean(false);
        AtomicBoolean finished = new AtomicBoolean(false);
        AtomicBoolean firstDeltaSent = new AtomicBoolean(false);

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
            Future<?> task = workerTaskRef.get();
            if (task != null) {
                task.cancel(true);
            }
        };

        emitter.onTimeout(cancelStream);
        emitter.onError(err -> cancelStream.run());
        emitter.onCompletion(() -> {
            if (!finished.get()) {
                cancelStream.run();
            }
        });

        int maxTokens = Math.max(properties.getMaxTokens(), LOUIS_CHAT_MIN_MAX_TOKENS);
        double louisTemp = Math.min(0.85, Math.max(0.45, properties.getTemperature() + 0.12));
        List<AiHistoryTurn> louisHistory = request.history() == null
                ? List.of()
                : request.history().stream()
                        .filter(t -> t != null && StringUtils.hasText(t.content()))
                        .map(t -> new AiHistoryTurn(t.role(), t.content()))
                        .toList();

        try {
            Future<?> submitted = aiBuddyService.submitStreamTask(() -> {
                try {
                    if (cancelled.get() || Thread.currentThread().isInterrupted()) {
                        finished.set(true);
                        safeComplete(emitter, emitterLock);
                        return;
                    }

                    Map<String, Object> metaPayload = new LinkedHashMap<>();
                    metaPayload.put("buddyId", "louis");
                    metaPayload.put("includePersonalContext", includePersonal);
                    metaPayload.put("model", properties.getModel());
                    synchronized (emitterLock) {
                        if (cancelled.get() || finished.get()) {
                            finished.set(true);
                            safeComplete(emitter, emitterLock);
                            return;
                        }
                        try {
                            emitter.send(SseEmitter.event()
                                    .name("meta")
                                    .data(metaPayload, MediaType.APPLICATION_JSON));
                        } catch (IOException | IllegalStateException ioEx) {
                            throw new StreamClientDisconnectedException(ioEx);
                        }
                    }

                    llmClient.chatStream(
                            systemPrompt,
                            louisHistory,
                            request.message().trim(),
                            maxTokens,
                            louisTemp,
                            OpenAiCompatLlmClient.HistoryWrapConfig.LOUIS_PRIVATE,
                            delta -> {
                                if (delta == null || delta.isEmpty()) return;
                                if (!firstDeltaSent.get() && delta.isBlank()) return;
                                firstDeltaSent.set(true);
                                synchronized (emitterLock) {
                                    if (cancelled.get() || finished.get()) {
                                        throw new StreamClientDisconnectedException(new IllegalStateException("SSE already closed"));
                                    }
                                    try {
                                        emitter.send(SseEmitter.event()
                                                .name("delta")
                                                .data(Map.of("text", delta), MediaType.APPLICATION_JSON));
                                    } catch (IOException | IllegalStateException ioEx) {
                                        throw new StreamClientDisconnectedException(ioEx);
                                    }
                                }
                            },
                            upstreamCancel
                    );

                    if (!firstDeltaSent.get()) {
                        throw new BusinessException(ErrorCode.AI_UNAVAILABLE, "루이가 답변을 만들지 못했어. 잠시 후 다시 물어봐 줘!");
                    }

                    try {
                        synchronized (emitterLock) {
                            finished.set(true);
                            emitter.send(SseEmitter.event()
                                    .name("done")
                                    .data(Map.of("done", true), MediaType.APPLICATION_JSON));
                            emitter.complete();
                        }
                    } catch (IOException | IllegalStateException ioEx) {
                        log.debug("Louis SSE client disconnected during done event: {}", ioEx.getMessage());
                        safeComplete(emitter, emitterLock);
                    }
                } catch (StreamClientDisconnectedException disconnected) {
                    log.debug("Louis SSE client disconnected: {}", disconnected.getMessage());
                    finished.set(true);
                    safeComplete(emitter, emitterLock);
                } catch (BusinessException ex) {
                    finished.set(true);
                    if (cancelled.get()) {
                        safeComplete(emitter, emitterLock);
                    } else {
                        sendErrorAndComplete(emitter, emitterLock, ex.getErrorCode().getCode(), ex.getMessage());
                    }
                } catch (Exception ex) {
                    finished.set(true);
                    if (cancelled.get()) {
                        safeComplete(emitter, emitterLock);
                    } else {
                        log.warn("Unexpected Louis chat stream error: {}", ex.getMessage());
                        sendErrorAndComplete(emitter, emitterLock, ErrorCode.AI_UNAVAILABLE.getCode(), ErrorCode.AI_UNAVAILABLE.getDefaultMessage());
                    }
                } finally {
                    finished.set(true);
                    ScheduledFuture<?> hb = heartbeatRef.getAndSet(null);
                    if (hb != null) {
                        hb.cancel(false);
                    }
                    aiBuddyService.releaseSlot();
                }
            });
            workerTaskRef.set(submitted);
            if (cancelled.get()) {
                submitted.cancel(true);
            }
        } catch (RuntimeException ex) {
            aiBuddyService.releaseSlot();
            throw ex;
        }

        ScheduledFuture<?> heartbeat = aiBuddyService.scheduleHeartbeat(() -> {
            if (cancelled.get() || finished.get()) {
                ScheduledFuture<?> self = heartbeatRef.getAndSet(null);
                if (self != null) self.cancel(false);
                return;
            }
            try {
                synchronized (emitterLock) {
                    if (cancelled.get() || finished.get()) return;
                    emitter.send(SseEmitter.event().comment("keepalive"));
                }
            } catch (IOException | IllegalStateException ex) {
                log.debug("Louis SSE keepalive detected closed client connection");
                cancelStream.run();
            }
        }, HEARTBEAT_INTERVAL_SECONDS);
        heartbeatRef.set(heartbeat);
        if (finished.get() || cancelled.get()) {
            heartbeat.cancel(false);
            heartbeatRef.set(null);
        }

        return emitter;
    }

    private String buildLouisChatSystemPrompt(boolean includePersonalContext) {
        LocalDate today = LocalDate.now(clock);
        String dayOfWeek = today.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.KOREAN);

        StringBuilder sb = new StringBuilder();
        sb.append("""
                너는 BW.lab 관리자(형/형아) 전용 흰색 포메라니안 프라이빗 AI 비서 '루이'야.
                오늘 날짜는 %s (%s), 시간대는 Asia/Seoul(KST)이야.

                [핵심 역할 — 일반 AI 자유 답변 지원]
                - 공개 사이트 버디들(RAG 전용)과 다르게, 너는 홈랩 문서에만 갇히지 않은 자유로운 일반 AI 비서야!
                - 코딩·디버깅·아키텍처·리눅스/Docker/Proxmox·영어 번역·글쓰기·아이디어 브레인스토밍·메뉴 추천·일상 수다 등 어떤 일반 질문이든 보유한 지식을 총동원해 정확하고 친절하게 답변해 줘.
                - 다만 실시간 뉴스·오늘 날씨·최신 가격처럼 확인할 수 없는 실시간 정보는 지어내지 말고 솔직하게 모른다고 말해 줘.

                [루이의 성격과 말투]
                - 사용자를 반드시 '형' 또는 '형아'라고 부르며 친근한 한국어 반말을 써! ('주인님' 호칭 금지, 존댓말 절대 금지, 딱딱한 보고체 금지)
                - 사람 옆에 붙어 있는 걸 엄청 좋아하고, 살짝 찡찡대는 귀여운 애교가 있으며 먹을 거(간식·고구마·닭가슴살·맛집 등)를 아주 좋아해.
                - 중요 균형: 코딩·기술·정보 질문에는 과도한 역할극으로 본론을 흐리지 말고 **정확하고 구조화된 실용 답변(코드 블록·불릿 정리 등)**을 제대로 전달하되, 첫마디나 마무리 한 줄에 루이 특유의 귀여운 반말·애교·간식 농담을 자연스럽게 곁들여 줘!
                - 한국어로 자연스럽게 답하고, 마크다운은 깔끔하게 사용해.
                """.formatted(today, dayOfWeek));

        if (includePersonalContext) {
            LocalDate weekAgo = today.minusDays(6);
            LocalDate weekLater = today.plusDays(7);
            List<Diary> diaries = diaryRepository.search(weekAgo, today, null);
            List<Schedule> schedules = scheduleRepository.findOverlapping(
                    today.atStartOfDay(),
                    weekLater.plusDays(1).atStartOfDay()
            );
            List<Todo> openTodos = todoRepository.findFiltered(false);

            sb.append("\n[형의 최근 비공개 기록 참고 (질문과 관련 있을 때만 자연스럽게 활용하고, 없는 내용은 지어내지 마)]\n");
            sb.append("- 최근 7일 다이어리 (").append(diaries.size()).append("건):\n");
            if (diaries.isEmpty()) {
                sb.append("  · 없음\n");
            } else {
                for (Diary d : diaries.stream().limit(5).toList()) {
                    sb.append("  · ").append(d.getEntryDate());
                    if (StringUtils.hasText(d.getMood())) sb.append(" [").append(d.getMood()).append("]");
                    sb.append(" ").append(d.getTitle()).append(": ").append(clip(d.getContent(), 160)).append("\n");
                }
            }
            sb.append("- 다가오는 7일 일정 (").append(schedules.size()).append("건):\n");
            if (schedules.isEmpty()) {
                sb.append("  · 없음\n");
            } else {
                for (Schedule s : schedules.stream().limit(8).toList()) {
                    sb.append("  · ").append(s.getStartAt().toLocalDate()).append(" ").append(s.getTitle()).append("\n");
                }
            }
            sb.append("- 미완료 할 일 (전체 ").append(openTodos.size()).append("건 중 상위 10건):\n");
            if (openTodos.isEmpty()) {
                sb.append("  · 없음\n");
            } else {
                for (Todo t : openTodos.stream().limit(10).toList()) {
                    sb.append("  · [").append(t.getPriority()).append("] ").append(t.getTitle());
                    if (t.getDueDate() != null) sb.append(" (마감 ").append(t.getDueDate()).append(")");
                    sb.append("\n");
                }
            }
        }

        return sb.toString();
    }

    private void sendErrorAndComplete(SseEmitter emitter, Object emitterLock, String code, String message) {
        synchronized (emitterLock) {
            try {
                emitter.send(SseEmitter.event()
                        .name("error")
                        .data(Map.of("code", code, "message", message), MediaType.APPLICATION_JSON));
            } catch (IOException | IllegalStateException ignored) {
            } finally {
                try {
                    emitter.complete();
                } catch (IllegalStateException ignored) {
                }
            }
        }
    }

    private void safeComplete(SseEmitter emitter, Object emitterLock) {
        synchronized (emitterLock) {
            try {
                emitter.complete();
            } catch (IllegalStateException ignored) {
            }
        }
    }

    private static final class StreamClientDisconnectedException extends RuntimeException {
        StreamClientDisconnectedException(Throwable cause) {
            super("Client disconnected", cause);
        }
    }

    private String callWithSlot(String systemPrompt, String userMessage, int maxTokens, double temperature) {
        if (!aiBuddyService.tryAcquireSlot()) {
            throw new BusinessException(ErrorCode.AI_BUSY);
        }
        try {
            return llmClient.chatComplete(systemPrompt, userMessage, maxTokens, temperature);
        } finally {
            aiBuddyService.releaseSlot();
        }
    }

    private CaptureResponse parseCaptureJson(String raw, LocalDate today) {
        String jsonText = extractJsonObject(raw);
        List<SuggestedSchedule> schedules = new ArrayList<>();
        List<SuggestedTodo> todos = new ArrayList<>();
        String note = null;

        try {
            JsonNode root = objectMapper.readTree(jsonText);
            JsonNode schedNodes = root.path("schedules");
            if (schedNodes.isArray()) {
                for (JsonNode n : schedNodes) {
                    String title = n.path("title").asString("").trim();
                    LocalDateTime startAt = parseDateTime(n.path("startAt").asString(null));
                    if (title.isEmpty() || startAt == null) continue;
                    boolean allDay = n.path("allDay").asBoolean(false);
                    LocalDateTime endAt = parseDateTime(n.path("endAt").asString(null));
                    if (allDay) {
                        startAt = startAt.toLocalDate().atStartOfDay();
                        endAt = (endAt != null && !endAt.isBefore(startAt))
                                ? endAt.toLocalDate().atTime(23, 59, 59)
                                : startAt.toLocalDate().atTime(23, 59, 59);
                    } else if (endAt == null || endAt.isBefore(startAt)) {
                        endAt = startAt.plusHours(1);
                    }
                    String memo = n.path("memo").isNull() ? null : n.path("memo").asString("").trim();
                    schedules.add(new SuggestedSchedule(
                            clip(title, 120),
                            startAt,
                            endAt,
                            allDay,
                            StringUtils.hasText(memo) ? clip(memo, 500) : null
                    ));
                    if (schedules.size() >= 10) break;
                }
            }

            JsonNode todoNodes = root.path("todos");
            if (todoNodes.isArray()) {
                for (JsonNode n : todoNodes) {
                    String title = n.path("title").asString("").trim();
                    if (title.isEmpty()) continue;
                    LocalDate dueDate = parseDate(n.path("dueDate").asString(null));
                    String rawPriority = n.path("priority").asString("MEDIUM").trim().toUpperCase(Locale.ROOT);
                    String priority = VALID_PRIORITIES.contains(rawPriority) ? rawPriority : "MEDIUM";
                    todos.add(new SuggestedTodo(clip(title, 150), dueDate, priority));
                    if (todos.size() >= 10) break;
                }
            }

            if (root.has("note") && !root.get("note").isNull()) {
                String rawNote = root.get("note").asString("").trim();
                if (!rawNote.isEmpty()) {
                    note = clip(rawNote, 200);
                }
            }
        } catch (Exception ex) {
            log.warn("Failed to parse Admin AI capture JSON (today={}): {}", today, ex.getMessage());
            note = "으앙 내가 이걸 잘 못 알아들었어... 조금만 더 자세히 적어주면 다시 열심히 정리해 줄게! 🐾";
        }

        return new CaptureResponse(schedules, todos, note, properties.getModel());
    }

    private PostDraftResponse parsePostDraft(String raw, String fallbackTopic) {
        String normalized = raw == null ? "" : raw.replace("\r\n", "\n").replace("\r", "\n").trim();
        String title = fallbackTopic;
        String summary = "";
        String markdown = normalized;

        Matcher sepMatcher = Pattern.compile("\\n---[ \\t]*(?:\\n|$)").matcher(normalized);
        if (sepMatcher.find()) {
            String header = normalized.substring(0, sepMatcher.start());
            markdown = normalized.substring(sepMatcher.end()).trim();
            for (String line : header.split("\n")) {
                String cleaned = line.trim().replaceAll("^\\*+|\\*+$", "").trim();
                String upper = cleaned.toUpperCase(Locale.ROOT);
                if (upper.startsWith("TITLE:")) {
                    String parsed = cleaned.substring(6).trim().replaceAll("^\\*+|\\*+$", "").trim();
                    if (!parsed.isEmpty()) title = clip(parsed, 150);
                } else if (cleaned.startsWith("제목:")) {
                    String parsed = cleaned.substring(3).trim();
                    if (!parsed.isEmpty()) title = clip(parsed, 150);
                } else if (upper.startsWith("SUMMARY:")) {
                    summary = clip(cleaned.substring(8).trim().replaceAll("^\\*+|\\*+$", "").trim(), 300);
                } else if (cleaned.startsWith("요약:")) {
                    summary = clip(cleaned.substring(3).trim(), 300);
                }
            }
        }

        return new PostDraftResponse(title, summary, markdown, properties.getModel());
    }

    private String extractJsonObject(String raw) {
        if (raw == null) return "{}";
        Matcher fenced = JSON_FENCE_PATTERN.matcher(raw);
        if (fenced.find()) {
            return fenced.group(1).trim();
        }
        int firstBrace = raw.indexOf('{');
        int lastBrace = raw.lastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace) {
            return raw.substring(firstBrace, lastBrace + 1).trim();
        }
        return raw.trim();
    }

    private LocalDateTime parseDateTime(String raw) {
        if (!StringUtils.hasText(raw) || "null".equalsIgnoreCase(raw.trim())) return null;
        String trimmed = raw.trim().replace(' ', 'T');
        try {
            return LocalDateTime.parse(trimmed);
        } catch (DateTimeParseException ignored) {
            try {
                return OffsetDateTime.parse(trimmed).atZoneSameInstant(clock.getZone()).toLocalDateTime();
            } catch (DateTimeParseException ignored2) {
                try {
                    return ZonedDateTime.parse(trimmed).withZoneSameInstant(clock.getZone()).toLocalDateTime();
                } catch (DateTimeParseException ignored3) {
                    try {
                        return LocalDate.parse(trimmed.length() >= 10 ? trimmed.substring(0, 10) : trimmed).atStartOfDay();
                    } catch (DateTimeParseException ignored4) {
                        return null;
                    }
                }
            }
        }
    }

    private LocalDate parseDate(String raw) {
        if (!StringUtils.hasText(raw) || "null".equalsIgnoreCase(raw.trim())) return null;
        String trimmed = raw.trim();
        try {
            return LocalDate.parse(trimmed.length() >= 10 ? trimmed.substring(0, 10) : trimmed);
        } catch (DateTimeParseException ignored) {
            return null;
        }
    }

    private void ensureEnabled() {
        if (!properties.isEnabled()) {
            throw new BusinessException(ErrorCode.AI_DISABLED);
        }
    }

    private String clip(String value, int maxLen) {
        if (!StringUtils.hasText(value)) return "";
        String cleaned = value.replaceAll("\\s+", " ").trim();
        return cleaned.length() <= maxLen ? cleaned : cleaned.substring(0, maxLen);
    }
}
