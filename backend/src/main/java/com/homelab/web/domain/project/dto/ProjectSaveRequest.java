package com.homelab.web.domain.project.dto;

import com.homelab.web.domain.project.ProjectType;
import com.homelab.web.global.validation.ValidationPatterns;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.util.List;

public record ProjectSaveRequest(
        @NotBlank(message = "프로젝트 제목을 입력해 주세요.")
        @Size(max = 200, message = "제목은 200자 이하로 입력해 주세요.")
        String title,

        @NotBlank(message = "slug를 입력해 주세요.")
        @Size(max = 150, message = "slug는 150자 이하로 입력해 주세요.")
        @Pattern(regexp = ValidationPatterns.SLUG_REGEX, message = "slug는 영문 소문자, 숫자, 하이픈(-)만 허용됩니다.")
        String slug,

        @NotNull(message = "프로젝트 유형(DEV/INFRA)을 선택해 주세요.")
        ProjectType type,

        @NotBlank(message = "프로젝트 요약을 입력해 주세요.")
        @Size(max = 500, message = "요약은 500자 이하로 입력해 주세요.")
        String summary,

        @NotBlank(message = "프로젝트 상세 본문을 입력해 주세요.")
        @Size(max = 200_000, message = "본문은 200,000자 이하로 입력해 주세요.")
        String content,

        List<@NotBlank(message = "기술 스택 항목은 비어 있을 수 없습니다.") @Size(max = 50) String> techStack,

        @Size(max = 100, message = "담당 역할은 100자 이하로 입력해 주세요.")
        String role,

        LocalDate startDate,

        LocalDate endDate,

        @Pattern(regexp = ValidationPatterns.HTTP_URL_REGEX, message = "GitHub URL은 http:// 또는 https://로 시작해야 합니다.")
        @Size(max = 500, message = "GitHub URL은 500자 이하로 입력해 주세요.")
        String githubUrl,

        @Pattern(regexp = ValidationPatterns.HTTP_URL_REGEX, message = "데모 URL은 http:// 또는 https://로 시작해야 합니다.")
        @Size(max = 500, message = "데모 URL은 500자 이하로 입력해 주세요.")
        String demoUrl,

        Long thumbnailId,

        Boolean featured,

        Boolean visible,

        @Min(value = 0, message = "정렬 순서는 0 이상이어야 합니다.")
        Integer sortOrder
) {
    public ProjectSaveRequest {
        techStack = techStack == null ? List.of() : List.copyOf(techStack);
        role = ValidationPatterns.blankToNull(role);
        githubUrl = ValidationPatterns.blankToNull(githubUrl);
        demoUrl = ValidationPatterns.blankToNull(demoUrl);
    }

    public boolean resolvedFeatured() {
        return Boolean.TRUE.equals(featured);
    }

    public boolean resolvedVisible() {
        return Boolean.TRUE.equals(visible);
    }

    public int resolvedSortOrder() {
        return sortOrder != null ? sortOrder : 100;
    }
}
