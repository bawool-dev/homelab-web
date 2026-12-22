package com.homelab.web.domain.dashboard;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record DashboardResponse(
        Counts counts,
        List<RecentUpdateItem> recentUpdates,
        VisitorStats visitorStats,
        AiAnalytics aiAnalytics,
        PersonalToday personalToday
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
            long totalThumbsUp,
            long totalThumbsDown,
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
            long avgLatencyMs,
            long thumbsUpCount,
            long thumbsDownCount
    ) {
    }

    public record RecentAiQueryItem(
            Long id,
            String buddyId,
            String modelName,
            String question,
            String answer,
            List<String> referencedSlugs,
            String status,
            String feedback,
            int latencyMs,
            boolean adminRequest,
            LocalDateTime createdAt
    ) {
    }

    public record PersonalToday(
            LocalDate today,
            boolean todayDiaryWritten,
            String todayDiaryTitle,
            String todayDiaryMood,
            long openTodoCount,
            long dueTodayTodoCount,
            long overdueTodoCount,
            long upcomingScheduleCount,
            List<UpcomingTodoItem> topOpenTodos,
            List<UpcomingScheduleItem> upcomingSchedules
    ) {
    }

    public record UpcomingTodoItem(
            Long id,
            String title,
            LocalDate dueDate,
            String priority
    ) {
    }

    public record UpcomingScheduleItem(
            Long id,
            String title,
            LocalDateTime startAt,
            LocalDateTime endAt,
            boolean allDay
    ) {
    }
}
