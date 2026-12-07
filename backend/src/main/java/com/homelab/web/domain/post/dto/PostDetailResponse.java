package com.homelab.web.domain.post.dto;

import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostStatus;

import java.time.LocalDateTime;

public record PostDetailResponse(
        Long id,
        String slug,
        String title,
        String summary,
        String content,
        PostSummaryResponse.CategoryRef category,
        Long thumbnailId,
        String thumbnailUrl,
        PostStatus status,
        LocalDateTime publishedAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        AdjacentPostRef previousPost,
        AdjacentPostRef nextPost
) {

    public record AdjacentPostRef(String slug, String title) {
        public static AdjacentPostRef from(Post post) {
            return post == null ? null : new AdjacentPostRef(post.getSlug(), post.getTitle());
        }
    }

    public static PostDetailResponse from(Post post, Post prev, Post next) {
        Long thumbId = post.getThumbnail() != null ? post.getThumbnail().getId() : null;
        String thumbUrl = post.getThumbnail() != null ? post.getThumbnail().getPublicUrl() : null;
        return new PostDetailResponse(
                post.getId(),
                post.getSlug(),
                post.getTitle(),
                post.getSummary(),
                post.getContent(),
                PostSummaryResponse.CategoryRef.from(post.getCategory()),
                thumbId,
                thumbUrl,
                post.getStatus(),
                post.getPublishedAt(),
                post.getCreatedAt(),
                post.getUpdatedAt(),
                AdjacentPostRef.from(prev),
                AdjacentPostRef.from(next)
        );
    }
}
