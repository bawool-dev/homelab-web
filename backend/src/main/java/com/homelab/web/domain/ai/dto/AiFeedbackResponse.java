package com.homelab.web.domain.ai.dto;

public record AiFeedbackResponse(
        Long queryLogId,
        String feedback
) {
}
