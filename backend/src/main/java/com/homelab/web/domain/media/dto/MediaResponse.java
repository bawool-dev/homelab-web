package com.homelab.web.domain.media.dto;

import com.homelab.web.domain.media.Media;

import java.time.LocalDateTime;

public record MediaResponse(
        Long id,
        String originalName,
        String url,
        String contentType,
        long fileSize,
        boolean usedAsThumbnail,
        long usageCount,
        LocalDateTime createdAt
) {

    public static MediaResponse from(Media media, long usageCount) {
        return new MediaResponse(
                media.getId(),
                media.getOriginalName(),
                media.getPublicUrl(),
                media.getContentType(),
                media.getFileSize(),
                usageCount > 0,
                usageCount,
                media.getCreatedAt()
        );
    }
}
