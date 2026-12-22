package com.homelab.web.domain.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AiFeedbackRequest(
        @NotNull(message = "질의 ID가 필요합니다.")
        Long queryLogId,

        @NotBlank(message = "피드백 토큰이 필요합니다.")
        @Size(max = 64, message = "피드백 토큰 형식이 올바르지 않습니다.")
        String feedbackToken,

        @NotBlank(message = "피드백 값을 입력해 주세요.")
        @Pattern(regexp = "^(UP|DOWN)$", message = "피드백은 UP 또는 DOWN만 가능합니다.")
        String feedback
) {
}
