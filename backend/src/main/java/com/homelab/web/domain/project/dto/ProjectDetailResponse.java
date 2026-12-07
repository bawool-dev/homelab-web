package com.homelab.web.domain.project.dto;

import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectType;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record ProjectDetailResponse(
        Long id,
        String slug,
        String title,
        ProjectType type,
        String summary,
        String content,
        List<String> techStack,
        String role,
        LocalDate startDate,
        LocalDate endDate,
        String githubUrl,
        String demoUrl,
        Long thumbnailId,
        String thumbnailUrl,
        boolean featured,
        boolean visible,
        int sortOrder,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {

    public static ProjectDetailResponse from(Project item) {
        Long thumbId = item.getThumbnail() != null ? item.getThumbnail().getId() : null;
        String thumbUrl = item.getThumbnail() != null ? item.getThumbnail().getPublicUrl() : null;
        return new ProjectDetailResponse(
                item.getId(),
                item.getSlug(),
                item.getTitle(),
                item.getType(),
                item.getSummary(),
                item.getContent(),
                List.copyOf(item.getTechStack()),
                item.getRole(),
                item.getStartDate(),
                item.getEndDate(),
                item.getGithubUrl(),
                item.getDemoUrl(),
                thumbId,
                thumbUrl,
                item.isFeatured(),
                item.isVisible(),
                item.getSortOrder(),
                item.getCreatedAt(),
                item.getUpdatedAt()
        );
    }
}
