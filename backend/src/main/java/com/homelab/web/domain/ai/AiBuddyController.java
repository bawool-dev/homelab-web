package com.homelab.web.domain.ai;

import com.homelab.web.domain.ai.dto.AiChatRequest;
import com.homelab.web.domain.ai.dto.AiFeedbackRequest;
import com.homelab.web.domain.ai.dto.AiFeedbackResponse;
import com.homelab.web.domain.ai.dto.AiStatusResponse;
import com.homelab.web.global.response.ApiResponse;
import com.homelab.web.global.web.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/api/v1/ai")
public class AiBuddyController {

    private final AiBuddyService aiBuddyService;
    private final CsrfTokenRepository csrfTokenRepository;

    public AiBuddyController(AiBuddyService aiBuddyService, CsrfTokenRepository csrfTokenRepository) {
        this.aiBuddyService = aiBuddyService;
        this.csrfTokenRepository = csrfTokenRepository;
    }

    @GetMapping("/status")
    public ApiResponse<AiStatusResponse> status() {
        return ApiResponse.of(aiBuddyService.getStatus());
    }

    @PostMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamChat(
            @Valid @RequestBody AiChatRequest request,
            HttpServletRequest httpRequest,
            Authentication authentication
    ) {
        return aiBuddyService.streamChat(
                request,
                ClientIpResolver.resolve(httpRequest),
                isAdminWithValidCsrf(authentication, httpRequest)
        );
    }

    @PostMapping("/feedback")
    public ApiResponse<AiFeedbackResponse> submitFeedback(@Valid @RequestBody AiFeedbackRequest request) {
        return ApiResponse.of(aiBuddyService.submitFeedback(request));
    }

    /**
     * /api/v1/ai/** 는 공개 방문자 접근을 위해 CSRF 필터 예외지만,
     * 관리자 무제한 쿼터 해제는 유효한 세션 + X-XSRF-TOKEN 일치 시에만 허용합니다.
     */
    private boolean isAdminWithValidCsrf(Authentication authentication, HttpServletRequest request) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            return false;
        }
        CsrfToken expected = csrfTokenRepository.loadToken(request);
        String provided = request.getHeader("X-XSRF-TOKEN");
        if (expected == null || !StringUtils.hasText(expected.getToken()) || !StringUtils.hasText(provided)) {
            return false;
        }
        return MessageDigest.isEqual(
                expected.getToken().getBytes(StandardCharsets.UTF_8),
                provided.trim().getBytes(StandardCharsets.UTF_8)
        );
    }
}
