package com.homelab.web.domain.profile.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CoreCompetencyDto(
        @NotBlank(message = "핵심 역량 제목을 입력해 주세요.")
        @Size(max = 100, message = "핵심 역량 제목은 100자 이하로 입력해 주세요.")
        String title,

        @NotBlank(message = "핵심 역량 설명을 입력해 주세요.")
        @Size(max = 300, message = "핵심 역량 설명은 300자 이하로 입력해 주세요.")
        String description
) {
}
