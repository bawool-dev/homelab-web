package com.homelab.web.domain.project.dto;

import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectType;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record ProjectSummaryResponse(
        Long id,
        String slug,
        String title,
        ProjectType type,
        String summary,
        List<String> techStack,
        LocalDate startDate,
        LocalDate endDate,
        String thumbnailUrl,
        boolean featured,
        boolean visible,
        int sortOrder,
        LocalDateTime updatedAt
) {

    public static ProjectSummaryResponse from(Project item) {
        String thumbUrl = item.getThumbnail() != null ? item.getThumbnail().getPublicUrl() : null;
        return new ProjectSummaryResponse(
                item.getId(),
                item.getSlug(),
                item.getTitle(),
                item.getType(),
                item.getSummary(),
                List.copyOf(item.getTechStack()),
                item.getStartDate(),
                item.getEndDate(),
                thumbUrl,
                item.isFeatured(),
                item.isVisible(),
                item.getSortOrder(),
                item.getUpdatedAt()
        );
    }
}
