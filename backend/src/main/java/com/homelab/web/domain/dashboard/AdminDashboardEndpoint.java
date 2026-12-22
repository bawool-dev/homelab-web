package com.homelab.web.domain.dashboard;

import com.homelab.web.domain.ai.AiDailyQuotaLimiter;
import com.homelab.web.domain.ai.AiProperties;
import com.homelab.web.domain.ai.AiQueryLogRepository;
import com.homelab.web.domain.personal.Diary;
import com.homelab.web.domain.personal.DiaryRepository;
import com.homelab.web.domain.personal.ScheduleRepository;
import com.homelab.web.domain.personal.Todo;
import com.homelab.web.domain.personal.TodoRepository;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.project.ProjectRepository;
import com.homelab.web.global.response.ApiResponse;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
public class AdminDashboardEndpoint {

    private final PostRepository postRepository;
    private final ProjectRepository projectRepository;
    private final AiQueryLogRepository aiQueryLogRepository;
    private final AiDailyQuotaLimiter aiDailyQuotaLimiter;
    private final AiProperties aiProperties;
    private final DiaryRepository diaryRepository;
    private final ScheduleRepository scheduleRepository;
    private final TodoRepository todoRepository;
    private final Clock clock;

    public AdminDashboardEndpoint(
            PostRepository postRepository,
            ProjectRepository projectRepository,
            AiQueryLogRepository aiQueryLogRepository,
            AiDailyQuotaLimiter aiDailyQuotaLimiter,
            AiProperties aiProperties,
            DiaryRepository diaryRepository,
            ScheduleRepository scheduleRepository,
            TodoRepository todoRepository,
            Clock clock
    ) {
        this.postRepository = postRepository;
        this.projectRepository = projectRepository;
        this.aiQueryLogRepository = aiQueryLogRepository;
        this.aiDailyQuotaLimiter = aiDailyQuotaLimiter;
        this.aiProperties = aiProperties;
        this.diaryRepository = diaryRepository;
        this.scheduleRepository = scheduleRepository;
        this.todoRepository = todoRepository;
        this.clock = clock;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<DashboardResponse> fetchDashboard() {
        DashboardResponse.Counts counts = new DashboardResponse.Counts(
                postRepository.countByStatus(PostStatus.PUBLISHED),
                postRepository.countByStatus(PostStatus.DRAFT),
                projectRepository.count(),
                projectRepository.countByVisibleTrue()
        );

        Stream<DashboardResponse.RecentUpdateItem> postItems = postRepository
                .findTop5ByOrderByUpdatedAtDescIdDesc()
                .stream()
                .map(p -> new DashboardResponse.RecentUpdateItem(
                        "POST",
                        p.getId(),
                        p.getTitle(),
                        p.getStatus().name(),
                        p.getUpdatedAt()
                ));

        Stream<DashboardResponse.RecentUpdateItem> projectItems = projectRepository
                .findTop5ByOrderByUpdatedAtDescIdDesc()
                .stream()
                .map(pr -> new DashboardResponse.RecentUpdateItem(
                        "PROJECT",
                        pr.getId(),
                        pr.getTitle(),
                        pr.isVisible() ? "VISIBLE" : "HIDDEN",
                        pr.getUpdatedAt()
                ));

        List<DashboardResponse.RecentUpdateItem> mergedTop5 = Stream.concat(postItems, projectItems)
                .sorted(Comparator.comparing(DashboardResponse.RecentUpdateItem::updatedAt).reversed())
                .limit(5)
                .toList();

        // 방문자 콘텐츠 조회 통계
        List<DashboardResponse.PopularContentItem> topPosts = postRepository
                .findTop5ByStatusOrderByViewCountDescIdDesc(PostStatus.PUBLISHED)
                .stream()
                .map(p -> new DashboardResponse.PopularContentItem(
                        p.getId(),
                        p.getTitle(),
                        p.getSlug(),
                        p.getCategory() != null ? p.getCategory().getName() : "IT Lab",
                        p.getViewCount()
                ))
                .toList();

        List<DashboardResponse.PopularContentItem> topProjects = projectRepository
                .findTop5ByVisibleTrueOrderByViewCountDescIdDesc()
                .stream()
                .map(pr -> new DashboardResponse.PopularContentItem(
                        pr.getId(),
                        pr.getTitle(),
                        pr.getSlug(),
                        pr.getType().name(),
                        pr.getViewCount()
                ))
                .toList();

        DashboardResponse.VisitorStats visitorStats = new DashboardResponse.VisitorStats(
                postRepository.sumPublishedViewCount(),
                projectRepository.sumVisibleViewCount(),
                topPosts,
                topProjects
        );

        // AI 버디 & 모델별 비교 통계
        AiDailyQuotaLimiter.QuotaSnapshot quota = aiDailyQuotaLimiter.snapshot();
        LocalDateTime startOfToday = LocalDate.now(clock).atStartOfDay();

        Map<String, Long> buddyMap = new LinkedHashMap<>();
        buddyMap.put("buggy", 0L);
        buddyMap.put("lumo", 0L);
        buddyMap.put("pip", 0L);
        for (Object[] row : aiQueryLogRepository.countGroupedByBuddy()) {
            String buddyId = String.valueOf(row[0]);
            long cnt = ((Number) row[1]).longValue();
            buddyMap.put(buddyId, cnt);
        }
        List<DashboardResponse.BuddyStatItem> buddyStats = buddyMap.entrySet().stream()
                .map(e -> new DashboardResponse.BuddyStatItem(e.getKey(), e.getValue()))
                .toList();

        List<DashboardResponse.ModelStatItem> modelStats = aiQueryLogRepository.aggregateByModel().stream()
                .map(row -> new DashboardResponse.ModelStatItem(
                        String.valueOf(row[0]),
                        ((Number) row[1]).longValue(),
                        row[2] != null ? ((Number) row[2]).longValue() : 0L,
                        row[3] != null ? ((Number) row[3]).longValue() : 0L,
                        row[4] != null ? Math.round(((Number) row[4]).doubleValue()) : 0L,
                        row[5] != null ? ((Number) row[5]).longValue() : 0L,
                        row[6] != null ? ((Number) row[6]).longValue() : 0L
                ))
                .toList();

        List<DashboardResponse.RecentAiQueryItem> recentQueries = aiQueryLogRepository
                .findTop30ByOrderByIdDesc()
                .stream()
                .map(log -> new DashboardResponse.RecentAiQueryItem(
                        log.getId(),
                        log.getBuddyId(),
                        log.getModelName(),
                        log.getQuestion(),
                        log.getAnswer(),
                        parseReferencedSlugs(log.getReferencedSlugs()),
                        log.getStatus(),
                        log.getFeedback(),
                        log.getLatencyMs(),
                        log.isAdminRequest(),
                        log.getCreatedAt()
                ))
                .toList();

        DashboardResponse.AiAnalytics aiAnalytics = new DashboardResponse.AiAnalytics(
                aiProperties.isEnabled(),
                aiProperties.getModel(),
                quota.todayVisitorCalls(),
                quota.dailyLimitGlobal(),
                quota.dailyLimitPerIp(),
                quota.todayUniqueIps(),
                aiQueryLogRepository.count(),
                aiQueryLogRepository.countByCreatedAtGreaterThanEqual(startOfToday),
                aiQueryLogRepository.countByStatus("RATE_LIMITED"),
                aiQueryLogRepository.countByStatus("ERROR"),
                aiQueryLogRepository.countByFeedback("UP"),
                aiQueryLogRepository.countByFeedback("DOWN"),
                buddyStats,
                modelStats,
                recentQueries
        );

        // M6 개인 스튜디오 오늘 요약 (오늘 다이어리 · 지금 이후 향후 7일 일정 · 미완료/마감/지연 TODO)
        LocalDateTime now = LocalDateTime.now(clock);
        LocalDate today = now.toLocalDate();
        Optional<Diary> todayDiary = diaryRepository.findByEntryDate(today);
        List<Todo> openTodos = todoRepository.findFiltered(false);
        long dueTodayTodoCount = openTodos.stream()
                .filter(t -> today.equals(t.getDueDate()))
                .count();
        long overdueTodoCount = openTodos.stream()
                .filter(t -> t.getDueDate() != null && t.getDueDate().isBefore(today))
                .count();
        List<DashboardResponse.UpcomingTodoItem> topOpenTodos = openTodos.stream()
                .limit(5)
                .map(t -> new DashboardResponse.UpcomingTodoItem(
                        t.getId(),
                        t.getTitle(),
                        t.getDueDate(),
                        t.getPriority().name()
                ))
                .toList();

        var allUpcomingSchedules = scheduleRepository
                .findOverlapping(now, today.plusDays(6).atTime(LocalTime.MAX));
        List<DashboardResponse.UpcomingScheduleItem> upcomingSchedules = allUpcomingSchedules
                .stream()
                .limit(5)
                .map(s -> new DashboardResponse.UpcomingScheduleItem(
                        s.getId(),
                        s.getTitle(),
                        s.getStartAt(),
                        s.getEndAt(),
                        s.isAllDay()
                ))
                .toList();

        DashboardResponse.PersonalToday personalToday = new DashboardResponse.PersonalToday(
                today,
                todayDiary.isPresent(),
                todayDiary.map(Diary::getTitle).orElse(null),
                todayDiary.map(Diary::getMood).orElse(null),
                openTodos.size(),
                dueTodayTodoCount,
                overdueTodoCount,
                allUpcomingSchedules.size(),
                topOpenTodos,
                upcomingSchedules
        );

        return ApiResponse.of(new DashboardResponse(counts, mergedTop5, visitorStats, aiAnalytics, personalToday));
    }

    private List<String> parseReferencedSlugs(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
