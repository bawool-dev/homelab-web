package com.homelab.web.domain.category.dto;

import com.homelab.web.global.validation.ValidationPatterns;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
        @NotBlank(message = "카테고리 이름을 입력해 주세요.")
        @Size(max = 50, message = "카테고리 이름은 50자 이하로 입력해 주세요.")
        String name,

        @NotBlank(message = "카테고리 slug를 입력해 주세요.")
        @Size(max = 80, message = "카테고리 slug는 80자 이하로 입력해 주세요.")
        @Pattern(regexp = ValidationPatterns.SLUG_REGEX, message = "slug는 영문 소문자, 숫자, 하이픈(-)만 입력할 수 있습니다.")
        String slug,

        @Min(value = 0, message = "정렬 순서는 0 이상이어야 합니다.")
        Integer sortOrder
) {
    public int resolvedSortOrder() {
        return sortOrder != null ? sortOrder : 100;
    }
}
