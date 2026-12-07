package com.homelab.web.domain.dashboard;

import java.time.LocalDateTime;
import java.util.List;

public record DashboardResponse(
        Counts counts,
        List<RecentUpdateItem> recentUpdates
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
}
