package com.homelab.web.global.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.util.StringUtils;

/**
 * Nginx(Cloudflare Real-IP 복원 후 X-Real-IP 덮어쓰기 전달) 환경에서 실제 방문자 IP를 추출합니다.
 * 클라이언트 위조가 가능한 X-Forwarded-For 첫 번째 값은 신뢰하지 않습니다.
 */
public final class ClientIpResolver {

    private ClientIpResolver() {
    }

    public static String resolve(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String realIp = request.getHeader("X-Real-IP");
        if (StringUtils.hasText(realIp)) {
            return realIp.trim();
        }
        String remote = request.getRemoteAddr();
        return StringUtils.hasText(remote) ? remote.trim() : "unknown";
    }
}
