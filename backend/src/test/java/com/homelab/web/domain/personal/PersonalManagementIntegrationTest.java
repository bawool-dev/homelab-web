package com.homelab.web.domain.personal;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.homelab.web.support.TestAuthHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PersonalManagementIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private DiaryRepository diaryRepository;

    @Autowired
    private ScheduleRepository scheduleRepository;

    @Autowired
    private TodoRepository todoRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private Clock clock;

    @BeforeEach
    void resetState() {
        diaryRepository.deleteAll();
        scheduleRepository.deleteAll();
        todoRepository.deleteAll();
        jdbcTemplate.update("UPDATE admin_user SET failed_count = 0, locked_until = NULL");
    }

    @Test
    @DisplayName("비로그인 사용자는 다이어리·일정·TODO 관리자 API에 일체 접근할 수 없다 (401 UNAUTHORIZED)")
    void unauthenticatedAccessBlocked() throws Exception {
        mockMvc.perform(get("/api/v1/admin/diary"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/schedules"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/todos"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("다이어리 CRUD, 날짜 중복 409, 기분/월 필터 검증 및 검색이 정상 동작한다 (FR-031 ~ FR-032)")
    void diaryCrudAndValidation() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        String createReq = """
                {
                  "entryDate": "2026-12-22",
                  "title": "홈랩 M6 착수",
                  "content": "다이어리, 일정, TODO를 한 번에 구축했다.",
                  "mood": "great"
                }
                """;

        MvcResult created = mockMvc.perform(post("/api/v1/admin/diary")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createReq))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.entryDate").value("2026-12-22"))
                .andExpect(jsonPath("$.data.mood").value("GREAT"))
                .andReturn();

        long id = objectMapper.readTree(created.getResponse().getContentAsString()).get("data").get("id").asLong();

        // 동일 날짜 중복 -> 409 DUPLICATE_RESOURCE
        mockMvc.perform(post("/api/v1/admin/diary")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createReq))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_RESOURCE"));

        // 허용되지 않은 기분 태그 -> 400 VALIDATION_ERROR
        mockMvc.perform(post("/api/v1/admin/diary")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createReq.replace("2026-12-22", "2026-12-23").replace("great", "ANGRY")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("mood"));

        // 월별 + 키워드 조회, LIKE 와일드카드 이스케이프 및 잘못된 월 형식 차단
        mockMvc.perform(get("/api/v1/admin/diary?month=2026-12&q=M6").session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(id));

        mockMvc.perform(get("/api/v1/admin/diary?month=2026-12&q=%25").session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(get("/api/v1/admin/diary?month=2026-99").session(auth.session()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        // 수정 및 삭제
        mockMvc.perform(put("/api/v1/admin/diary/" + id)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "entryDate": "2026-12-22",
                                  "title": "홈랩 M6 완료",
                                  "content": "테스트까지 완료!",
                                  "mood": "CALM"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("홈랩 M6 완료"))
                .andExpect(jsonPath("$.data.mood").value("CALM"));

        mockMvc.perform(delete("/api/v1/admin/diary/" + id)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/admin/diary/" + id).session(auth.session()))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("일정 CRUD, 시간 역전(endAt < startAt) 400 차단 및 기간 겹침 조회가 동작한다 (FR-033 ~ FR-034)")
    void scheduleCrudAndRangeQuery() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        // 종료 시각 < 시작 시각 -> 400 VALIDATION_ERROR
        mockMvc.perform(post("/api/v1/admin/schedules")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "역전 일정",
                                  "startAt": "2026-12-22T15:00:00",
                                  "endAt": "2026-12-22T14:00:00",
                                  "allDay": false
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("endAt"));

        // 정상 일정 2건 등록 (12월 22일, 1월 5일)
        MvcResult dec = mockMvc.perform(post("/api/v1/admin/schedules")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "FIREBAT F2 Magnitude 설치",
                                  "startAt": "2026-12-22T20:00:00",
                                  "endAt": "2026-12-22T22:00:00",
                                  "allDay": false,
                                  "memo": "Qwen3-30B-A3B 테스트"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        long decId = objectMapper.readTree(dec.getResponse().getContentAsString()).get("data").get("id").asLong();

        mockMvc.perform(post("/api/v1/admin/schedules")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "새해 백업 리허설",
                                  "startAt": "2027-01-05T00:00:00",
                                  "endAt": "2027-01-05T23:59:59",
                                  "allDay": true
                                }
                                """))
                .andExpect(status().isCreated());

        // 자정에 정확히 끝나는 일정 (12/31 22:00 ~ 1/1 00:00) -> 12월에는 포함, 1월에는 미포함 (#3)
        mockMvc.perform(post("/api/v1/admin/schedules")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "연말 자정 종료 일정",
                                  "startAt": "2026-12-31T22:00:00",
                                  "endAt": "2027-01-01T00:00:00",
                                  "allDay": false
                                }
                                """))
                .andExpect(status().isCreated());

        // 다음 달 1일 00:00 시작 종일 일정 -> 12월 반열린 조회(< 2027-01-01 00:00)에는 미포함, 1월에는 포함
        mockMvc.perform(post("/api/v1/admin/schedules")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "신정 종일 일정",
                                  "startAt": "2027-01-01T00:00:00",
                                  "endAt": "2027-01-01T23:59:59",
                                  "allDay": true
                                }
                                """))
                .andExpect(status().isCreated());

        // 12월 범위 조회 -> 2건(12/22, 12/31~1/1 00:00), 1월 범위 조회 -> 2건(1/1, 1/5)
        mockMvc.perform(get("/api/v1/admin/schedules?from=2026-12-01&to=2026-12-31").session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].id").value(decId));

        mockMvc.perform(get("/api/v1/admin/schedules?from=2027-01-01&to=2027-01-31").session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].title").value("신정 종일 일정"))
                .andExpect(jsonPath("$.data[1].title").value("새해 백업 리허설"));

        // 조회 기간 역전 -> 400
        mockMvc.perform(get("/api/v1/admin/schedules?from=2026-12-31&to=2026-12-01").session(auth.session()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        // 수정 & 삭제
        mockMvc.perform(put("/api/v1/admin/schedules/" + decId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "Magnitude + Gemma 테스트",
                                  "startAt": "2026-12-22T20:30:00",
                                  "endAt": "2026-12-22T22:30:00",
                                  "allDay": false,
                                  "memo": "변경됨"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Magnitude + Gemma 테스트"));

        mockMvc.perform(delete("/api/v1/admin/schedules/" + decId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("TODO 생성, 마감일/우선순위 정렬, 완료 토글(doneAt 자동 기록·초기화) 및 필터가 동작한다 (FR-035 ~ FR-036)")
    void todoCrudOrderingAndToggle() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        // 1) 마감일 없음(LOW), 2) 12/25(MEDIUM), 3) 12/23(HIGH)
        mockMvc.perform(post("/api/v1/admin/todos")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"언젠가 할 일","priority":"LOW"}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/admin/todos")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"둘째 마감","dueDate":"2026-12-25"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.priority").value("MEDIUM"));

        MvcResult urgent = mockMvc.perform(post("/api/v1/admin/todos")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"집 서버 UFW 443 적용","dueDate":"2026-12-23","priority":"HIGH"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.done").value(false))
                .andExpect(jsonPath("$.data.doneAt").isEmpty())
                .andReturn();
        long urgentId = objectMapper.readTree(urgent.getResponse().getContentAsString()).get("data").get("id").asLong();

        // 정렬 확인: 12/23 -> 12/25 -> 마감일 없음
        mockMvc.perform(get("/api/v1/admin/todos").session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].title").value("집 서버 UFW 443 적용"))
                .andExpect(jsonPath("$.data[1].title").value("둘째 마감"))
                .andExpect(jsonPath("$.data[2].title").value("언젠가 할 일"));

        // 완료 지정(?done=true) -> done=true, doneAt 기록; 이미 완료된 항목에 ?done=true 재요청해도 그대로 유지 (#5)
        mockMvc.perform(patch("/api/v1/admin/todos/" + urgentId + "/toggle?done=true")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.done").value(true))
                .andExpect(jsonPath("$.data.doneAt").isNotEmpty());

        mockMvc.perform(patch("/api/v1/admin/todos/" + urgentId + "/toggle?done=true")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.done").value(true))
                .andExpect(jsonPath("$.data.doneAt").isNotEmpty());

        mockMvc.perform(get("/api/v1/admin/todos?done=true").session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(urgentId));

        // 미완료 지정(?done=false) -> done=false, doneAt=null
        mockMvc.perform(patch("/api/v1/admin/todos/" + urgentId + "/toggle?done=false")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.done").value(false))
                .andExpect(jsonPath("$.data.doneAt").isEmpty());

        // 삭제
        mockMvc.perform(delete("/api/v1/admin/todos/" + urgentId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isNoContent());

        // 대시보드 personalToday 요약 필드 포함 검증
        mockMvc.perform(get("/api/v1/admin/dashboard").session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.personalToday.today").isNotEmpty())
                .andExpect(jsonPath("$.data.personalToday.todayDiaryWritten").value(false))
                .andExpect(jsonPath("$.data.personalToday.openTodoCount").value(2))
                .andExpect(jsonPath("$.data.personalToday.topOpenTodos.length()").value(2));
    }

    @Test
    @DisplayName("대시보드 personalToday는 이미 끝난 일정을 제외하고 향후 7일 전체 건수(upcomingScheduleCount)와 상위 5건을 반환한다")
    void dashboardPersonalTodayExcludesEndedSchedulesAndCountsUpcoming() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);
        LocalDateTime now = LocalDateTime.now(clock);
        LocalDate today = now.toLocalDate();

        diaryRepository.save(new Diary(today, "오늘의 개발 회고", "내용", "GREAT"));

        // 이미 종료된 일정 (1시간 전 종료) -> 대시보드에서 제외되어야 함
        scheduleRepository.save(new Schedule("이미 끝난 회의", now.minusHours(2), now.minusHours(1), false, null));

        // 향후 7일 이내 예정 일정 6건 (5건 초과 시 upcomingScheduleCount=6, 목록은 상위 5건)
        scheduleRepository.save(new Schedule("진행 중 작업", now.minusMinutes(10), now.plusMinutes(30), false, null));
        for (int i = 1; i <= 5; i++) {
            scheduleRepository.save(new Schedule(
                    i == 1 ? "내일 면접" : "예정 일정 " + i,
                    today.plusDays(i).atTime(10, 0),
                    today.plusDays(i).atTime(11, 0),
                    false,
                    null
            ));
        }

        // 7일 뒤 자정(00:00:00) 시작 일정 -> 7일 범위 밖이므로 제외되어야 함 (MariaDB DATETIME(0) 반열린 구간 검증)
        scheduleRepository.save(new Schedule(
                "8일째 새벽 일정",
                today.plusDays(7).atStartOfDay(),
                today.plusDays(7).atTime(23, 59, 59),
                true,
                null
        ));

        mockMvc.perform(get("/api/v1/admin/dashboard").session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.personalToday.todayDiaryWritten").value(true))
                .andExpect(jsonPath("$.data.personalToday.todayDiaryTitle").value("오늘의 개발 회고"))
                .andExpect(jsonPath("$.data.personalToday.todayDiaryMood").value("GREAT"))
                .andExpect(jsonPath("$.data.personalToday.upcomingScheduleCount").value(6))
                .andExpect(jsonPath("$.data.personalToday.upcomingSchedules.length()").value(5))
                .andExpect(jsonPath("$.data.personalToday.upcomingSchedules[0].title").value("진행 중 작업"))
                .andExpect(jsonPath("$.data.personalToday.upcomingSchedules[1].title").value("내일 면접"));
    }
}
