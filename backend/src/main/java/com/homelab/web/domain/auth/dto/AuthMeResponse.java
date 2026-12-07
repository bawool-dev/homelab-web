package com.homelab.web.domain.auth.dto;

import com.homelab.web.domain.auth.AdminUser;

import java.time.LocalDateTime;

public record AuthMeResponse(
        Long id,
        String username,
        LocalDateTime lastLoginAt
) {

    public static AuthMeResponse from(AdminUser adminUser) {
        return new AuthMeResponse(
                adminUser.getId(),
                adminUser.getUsername(),
                adminUser.getLastLoginAt()
        );
    }
}
