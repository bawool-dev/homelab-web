package com.homelab.web.domain.category.dto;

import com.homelab.web.domain.category.Category;

public record CategoryResponse(
        Long id,
        String name,
        String slug,
        int sortOrder,
        long postCount
) {

    public static CategoryResponse from(Category category, long postCount) {
        return new CategoryResponse(
                category.getId(),
                category.getName(),
                category.getSlug(),
                category.getSortOrder(),
                postCount
        );
    }
}
