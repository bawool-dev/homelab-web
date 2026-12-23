package com.homelab.web.domain.ai.dto;

import java.util.List;

public record AiChatResponse(
        String buddyId,
        String leadLine,
        String answer,
        List<AiLinkSuggestion> links,
        String model,
        String source
) {
    public record AiLinkSuggestion(
            String label,
            String to,
            String meta
    ) {
    }

    public record AiCitation(
            String title,
            String section,
            String to,
            String type
    ) {
    }
}
