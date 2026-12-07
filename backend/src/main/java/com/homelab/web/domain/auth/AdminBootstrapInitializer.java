package com.homelab.web.domain.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Component
public class AdminBootstrapInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapInitializer.class);

    private final AdminUserRepository adminUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final String initialUsername;
    private final String initialPassword;

    public AdminBootstrapInitializer(
            AdminUserRepository adminUserRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.admin.username:}") String initialUsername,
            @Value("${app.admin.initial-password:}") String initialPassword
    ) {
        this.adminUserRepository = adminUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.initialUsername = initialUsername;
        this.initialPassword = initialPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (adminUserRepository.count() > 0) {
            return;
        }
        if (!StringUtils.hasText(initialUsername) || !StringUtils.hasText(initialPassword)) {
            log.warn("admin_user 테이블이 비어 있으나 ADMIN_USERNAME / ADMIN_INITIAL_PASSWORD 환경변수가 설정되지 않았습니다.");
            return;
        }
        String hashed = passwordEncoder.encode(initialPassword);
        adminUserRepository.save(new AdminUser(initialUsername.trim(), hashed));
        log.info("초기 관리자 계정을 생성했습니다. username={}", initialUsername.trim());
    }
}
