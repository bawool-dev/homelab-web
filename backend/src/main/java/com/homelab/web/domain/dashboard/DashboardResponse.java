package com.homelab.web.domain.dashboard;

import java.time.LocalDateTime;
import java.util.List;

public record DashboardResponse(
        Counts counts,
        List<RecentUpdateItem> recentUpdates,
        VisitorStats visitorStats,
        AiAnalytics aiAnalytics
) {

    public record Counts(
            long publishedPosts,
            long draftPosts,
            long totalProjects,
            long visibleProjects
    ) {
    }

    public record RecentUpdateItem(
            String contentType,
            Long id,
            String title,
            String status,
            LocalDateTime updatedAt
    ) {
    }

    public record VisitorStats(
            long totalPostViews,
            long totalProjectViews,
            List<PopularContentItem> topPosts,
            List<PopularContentItem> topProjects
    ) {
    }

    public record PopularContentItem(
            Long id,
            String title,
            String slug,
            String categoryOrType,
            long viewCount
    ) {
    }

    public record AiAnalytics(
            boolean enabled,
            String currentModel,
            int todayVisitorCalls,
            int dailyLimitGlobal,
            int dailyLimitPerIp,
            int todayUniqueIps,
            long totalQueries,
            long todayTotalQueries,
            long rateLimitedCount,
            long errorCount,
            List<BuddyStatItem> buddyStats,
            List<ModelStatItem> modelStats,
            List<RecentAiQueryItem> recentQueries
    ) {
    }

    public record BuddyStatItem(
            String buddyId,
            long count
    ) {
    }

    public record ModelStatItem(
            String modelName,
            long totalCalls,
            long successCalls,
            long errorCalls,
            long avgLatencyMs
    ) {
    }

    public record RecentAiQueryItem(
            Long id,
            String buddyId,
            String modelName,
            String question,
            String status,
            int latencyMs,
            boolean adminRequest,
            LocalDateTime createdAt
    ) {
    }
}
