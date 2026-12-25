package com.homelab.web.domain.ai;

import com.homelab.web.domain.ai.dto.AdminAiDtos.CaptureRequest;
import com.homelab.web.domain.ai.dto.AdminAiDtos.CaptureResponse;
import com.homelab.web.domain.ai.dto.AdminAiDtos.LouisChatRequest;
import com.homelab.web.domain.ai.dto.AdminAiDtos.PostDraftRequest;
import com.homelab.web.domain.ai.dto.AdminAiDtos.PostDraftResponse;
import com.homelab.web.domain.ai.dto.AdminAiDtos.WeeklyReviewRequest;
import com.homelab.web.domain.ai.dto.AdminAiDtos.WeeklyReviewResponse;
import com.homelab.web.global.response.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * 관리자 전용 Private Local AI 비서 API (/api/v1/admin/ai/**).
 * - Spring Security 세션 인증 + CSRF + Cloudflare Access로 이중 보호됩니다.
 */
@RestController
@RequestMapping("/api/v1/admin/ai")
public class AdminAiAssistantController {

    private final AdminAiAssistantService assistantService;

    public AdminAiAssistantController(AdminAiAssistantService assistantService) {
        this.assistantService = assistantService;
    }

    @PostMapping("/parse-capture")
    public ApiResponse<CaptureResponse> parseCapture(@Valid @RequestBody CaptureRequest request) {
        return ApiResponse.of(assistantService.parseCapture(request));
    }

    @PostMapping("/weekly-review")
    public ApiResponse<WeeklyReviewResponse> weeklyReview(
            @Valid @RequestBody(required = false) WeeklyReviewRequest request
    ) {
        Integer days = request != null ? request.days() : 7;
        return ApiResponse.of(assistantService.generateWeeklyReview(days));
    }

    @PostMapping("/draft-post")
    public ApiResponse<PostDraftResponse> draftPost(@Valid @RequestBody PostDraftRequest request) {
        return ApiResponse.of(assistantService.generatePostDraft(request));
    }

    @PostMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamLouisChat(@Valid @RequestBody LouisChatRequest request) {
        return assistantService.streamLouisChat(request);
    }
}
