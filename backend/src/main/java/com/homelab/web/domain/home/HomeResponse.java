package com.homelab.web.domain.home;

import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.dto.PostSummaryResponse;
import com.homelab.web.domain.profile.Profile;
import com.homelab.web.domain.profile.dto.CoreCompetencyDto;
import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectType;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record HomeResponse(
        HomeProfileSummary profile,
        List<FeaturedProjectCard> featuredProjects,
        List<LatestPostItem> latestPosts,
        ServerStatus serverStatus
) {

    public record ServerStatus(
            long uptimeSeconds,
            LocalDateTime deployedAt,
            LocalDateTime lastBackupAt,
            boolean aiEnabled,
            String aiStatus,
            Long aiAvgLatencyMs24h,
            long aiSuccessCount24h
    ) {
    }

    public record HomeProfileSummary(
            String name,
            String headline,
            List<CoreCompetencyDto> coreCompetencies,
            String githubUrl
    ) {
        public static HomeProfileSummary from(Profile profile) {
            return new HomeProfileSummary(
                    profile.getName(),
                    profile.getHeadline(),
                    List.copyOf(profile.getCoreCompetencies()),
                    profile.getGithubUrl()
            );
        }
    }

    public record FeaturedProjectCard(
            Long id,
            String slug,
            String title,
            ProjectType type,
            String summary,
            List<String> techStack,
            String thumbnailUrl,
            LocalDate startDate,
            LocalDate endDate
    ) {
        public static FeaturedProjectCard from(Project p) {
            String thumb = p.getThumbnail() != null ? p.getThumbnail().getPublicUrl() : null;
            return new FeaturedProjectCard(
                    p.getId(),
                    p.getSlug(),
                    p.getTitle(),
                    p.getType(),
                    p.getSummary(),
                    List.copyOf(p.getTechStack()),
                    thumb,
                    p.getStartDate(),
                    p.getEndDate()
            );
        }
    }

    public record LatestPostItem(
            Long id,
            String slug,
            String title,
            PostSummaryResponse.CategoryRef category,
            LocalDateTime publishedAt
    ) {
        public static LatestPostItem from(Post p) {
            return new LatestPostItem(
                    p.getId(),
                    p.getSlug(),
                    p.getTitle(),
                    PostSummaryResponse.CategoryRef.from(p.getCategory()),
                    p.getPublishedAt()
            );
        }
    }
}
