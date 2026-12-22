package com.homelab.web.domain.ai.dto;

public record AiStatusResponse(
        boolean enabled,
        String model,
        int maxConcurrent,
        int availableSlots
) {
}
