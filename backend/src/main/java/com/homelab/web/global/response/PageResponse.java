package com.homelab.web.global.response;

import org.springframework.data.domain.Page;

import java.util.List;

public record PageResponse<T>(
        List<T> data,
        PageMeta page
) {

    public record PageMeta(
            int page,
            int size,
            long totalElements,
            int totalPages,
            boolean hasNext,
            boolean hasPrevious
    ) {
    }

    public static <T> PageResponse<T> from(Page<T> springPage) {
        PageMeta meta = new PageMeta(
                springPage.getNumber() + 1,
                springPage.getSize(),
                springPage.getTotalElements(),
                springPage.getTotalPages(),
                springPage.hasNext(),
                springPage.hasPrevious()
        );
        return new PageResponse<>(springPage.getContent(), meta);
    }
}
