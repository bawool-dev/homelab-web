package com.homelab.web.domain.dashboard;

import com.homelab.web.domain.ai.AiDailyQuotaLimiter;
import com.homelab.web.domain.ai.AiProperties;
import com.homelab.web.domain.ai.AiQueryLogRepository;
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
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
public class AdminDashboardEndpoint {

    private final PostRepository postRepository;
    private final ProjectRepository projectRepository;
    private final AiQueryLogRepository aiQueryLogRepository;
    private final AiDailyQuotaLimiter aiDailyQuotaLimiter;
    private final AiProperties aiProperties;
    private final Clock clock;

    public AdminDashboardEndpoint(
            PostRepository postRepository,
            ProjectRepository projectRepository,
            AiQueryLogRepository aiQueryLogRepository,
            AiDailyQuotaLimiter aiDailyQuotaLimiter,
            AiProperties aiProperties,
            Clock clock
    ) {
        this.postRepository = postRepository;
        this.projectRepository = projectRepository;
        this.aiQueryLogRepository = aiQueryLogRepository;
        this.aiDailyQuotaLimiter = aiDailyQuotaLimiter;
        this.aiProperties = aiProperties;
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
                        row[4] != null ? Math.round(((Number) row[4]).doubleValue()) : 0L
                ))
                .toList();

        List<DashboardResponse.RecentAiQueryItem> recentQueries = aiQueryLogRepository
                .findTop15ByOrderByIdDesc()
                .stream()
                .map(log -> new DashboardResponse.RecentAiQueryItem(
                        log.getId(),
                        log.getBuddyId(),
                        log.getModelName(),
                        log.getQuestion(),
                        log.getStatus(),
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
                buddyStats,
                modelStats,
                recentQueries
        );

        return ApiResponse.of(new DashboardResponse(counts, mergedTop5, visitorStats, aiAnalytics));
    }
}
