package com.homelab.web.domain.post.dto;

import com.homelab.web.domain.category.Category;
import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostStatus;

import java.time.LocalDateTime;

public record PostSummaryResponse(
        Long id,
        String slug,
        String title,
        String summary,
        CategoryRef category,
        String thumbnailUrl,
        PostStatus status,
        LocalDateTime publishedAt,
        LocalDateTime updatedAt
) {

    public record CategoryRef(Long id, String name, String slug) {
        public static CategoryRef from(Category category) {
            return new CategoryRef(category.getId(), category.getName(), category.getSlug());
        }
    }

    public static PostSummaryResponse from(Post post) {
        String thumbUrl = post.getThumbnail() != null ? post.getThumbnail().getPublicUrl() : null;
        return new PostSummaryResponse(
                post.getId(),
                post.getSlug(),
                post.getTitle(),
                post.getSummary(),
                CategoryRef.from(post.getCategory()),
                thumbUrl,
                post.getStatus(),
                post.getPublishedAt(),
                post.getUpdatedAt()
        );
    }
}
