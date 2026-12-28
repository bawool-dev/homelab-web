package com.homelab.web.domain.post.dto;

import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.global.validation.ValidationPatterns;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PostSaveRequest(
        @NotBlank(message = "게시글 제목을 입력해 주세요.")
        @Size(max = 200, message = "제목은 200자 이하로 입력해 주세요.")
        String title,

        @NotBlank(message = "slug를 입력해 주세요.")
        @Size(max = 150, message = "slug는 150자 이하로 입력해 주세요.")
        @Pattern(regexp = ValidationPatterns.SLUG_REGEX, message = "slug는 영문 소문자, 숫자, 하이픈(-)만 허용됩니다.")
        String slug,

        @NotNull(message = "카테고리를 선택해 주세요.")
        Long categoryId,

        @Size(max = 500, message = "요약은 500자 이하로 입력해 주세요.")
        String summary,

        @NotBlank(message = "본문 내용을 입력해 주세요.")
        @Size(max = 200_000, message = "본문은 200,000자 이하로 입력해 주세요.")
        String content,

        Long thumbnailId,

        @NotNull(message = "공개 상태를 선택해 주세요.")
        PostStatus status
) {
    public PostSaveRequest {
        summary = ValidationPatterns.blankToNull(summary);
    }
}
