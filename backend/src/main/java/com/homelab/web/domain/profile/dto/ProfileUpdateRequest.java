package com.homelab.web.domain.profile.dto;

import com.homelab.web.global.validation.ValidationPatterns;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ProfileUpdateRequest(
        @NotBlank(message = "이름을 입력해 주세요.")
        @Size(max = 100, message = "이름은 100자 이하로 입력해 주세요.")
        String name,

        @NotBlank(message = "한 줄 소개를 입력해 주세요.")
        @Size(max = 255, message = "한 줄 소개는 255자 이하로 입력해 주세요.")
        String headline,

        @NotNull(message = "핵심 역량을 입력해 주세요.")
        @Size(min = 1, max = 5, message = "핵심 역량은 1개 이상 5개 이하로 입력해 주세요.")
        @Valid
        List<CoreCompetencyDto> coreCompetencies,

        @NotBlank(message = "자기소개를 입력해 주세요.")
        @Size(max = 20000, message = "자기소개는 20,000자 이하로 입력해 주세요.")
        String intro,

        @NotBlank(message = "경력을 입력해 주세요.")
        @Size(max = 20000, message = "경력은 20,000자 이하로 입력해 주세요.")
        String career,

        @NotNull(message = "기술 스택을 입력해 주세요.")
        @Valid
        List<SkillGroupDto> skills,

        @Email(message = "올바른 이메일 형식을 입력해 주세요.")
        @Size(max = 255, message = "이메일은 255자 이하로 입력해 주세요.")
        String email,

        @Pattern(regexp = ValidationPatterns.HTTP_URL_REGEX, message = "GitHub URL은 http:// 또는 https://로 시작해야 합니다.")
        @Size(max = 500, message = "GitHub URL은 500자 이하로 입력해 주세요.")
        String githubUrl
) {
    public ProfileUpdateRequest {
        email = ValidationPatterns.blankToNull(email);
        githubUrl = ValidationPatterns.blankToNull(githubUrl);
    }
}
