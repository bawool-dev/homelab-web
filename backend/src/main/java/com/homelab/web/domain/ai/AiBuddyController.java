package com.homelab.web.domain.ai;

import com.homelab.web.domain.ai.dto.AiChatRequest;
import com.homelab.web.domain.ai.dto.AiChatResponse;
import com.homelab.web.domain.ai.dto.AiStatusResponse;
import com.homelab.web.global.response.ApiResponse;
import com.homelab.web.global.web.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/v1/ai")
public class AiBuddyController {

    private final AiBuddyService aiBuddyService;

    public AiBuddyController(AiBuddyService aiBuddyService) {
        this.aiBuddyService = aiBuddyService;
    }

    @GetMapping("/status")
    public ApiResponse<AiStatusResponse> status() {
        return ApiResponse.of(aiBuddyService.getStatus());
    }

    @PostMapping("/chat")
    public ApiResponse<AiChatResponse> chat(
            @Valid @RequestBody AiChatRequest request,
            HttpServletRequest httpRequest,
            Authentication authentication
    ) {
        return ApiResponse.of(aiBuddyService.chat(
                request,
                ClientIpResolver.resolve(httpRequest),
                isAdminAuthenticated(authentication)
        ));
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
                isAdminAuthenticated(authentication)
        );
    }

    private boolean isAdminAuthenticated(Authentication authentication) {
        return authentication != null
                && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken);
    }
}
