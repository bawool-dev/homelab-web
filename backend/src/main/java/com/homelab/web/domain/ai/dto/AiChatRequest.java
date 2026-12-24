package com.homelab.web.domain.ai.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record AiChatRequest(
        @NotBlank(message = "질문을 입력해 주세요.")
        @Size(max = 500, message = "질문은 500자 이하로 입력해 주세요.")
        String message,

        @Pattern(regexp = "^(buggy|lumo|pip)$", message = "지원하지 않는 버디입니다.")
        String buddyId,

        @Size(max = 6, message = "대화 이력은 최대 6개까지 전달할 수 있습니다.")
        @Valid
        List<AiHistoryTurn> history,

        @Pattern(regexp = "^(POST|PROJECT)$", message = "컨텍스트 유형은 POST 또는 PROJECT만 가능합니다.")
        String contextType,

        @Size(max = 150, message = "컨텍스트 슬러그는 150자 이하로 입력해 주세요.")
        @Pattern(regexp = "^[a-z0-9-]+$", message = "컨텍스트 슬러그 형식이 올바르지 않습니다.")
        String contextSlug,

        @Pattern(regexp = "^(buggy|lumo|pip)$", message = "지원하지 않는 버디입니다.")
        String lastBuddyId
) {
    public record AiHistoryTurn(
            @NotBlank
            @Pattern(regexp = "^(user|assistant)$")
            String role,

            @NotBlank
            @Size(max = 800)
            String content
    ) {
    }
}
