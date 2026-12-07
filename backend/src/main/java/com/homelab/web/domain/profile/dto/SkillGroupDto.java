package com.homelab.web.domain.profile.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record SkillGroupDto(
        @NotBlank(message = "기술 분야명을 입력해 주세요.")
        @Size(max = 50, message = "기술 분야명은 50자 이하로 입력해 주세요.")
        String category,

        @NotEmpty(message = "기술 항목을 1개 이상 입력해 주세요.")
        List<@NotBlank(message = "기술 항목은 비어 있을 수 없습니다.") @Size(max = 50) String> items
) {
}
