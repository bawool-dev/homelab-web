package com.homelab.web.domain.auth;

import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    static final int MAX_FAILED_ATTEMPTS = 5;
    static final Duration LOCK_DURATION = Duration.ofMinutes(10);

    // 존재하지 않는 아이디 입력 시 타이밍 공격 완화용 더미 BCrypt 해시
    private static final String DUMMY_BCRYPT_HASH =
            "$2a$10$7EqJtq98hPqEX7fNZaFWoOHi6M1s9c0k8j4d8yX8S9Y3xQ5o6m7rW";

    private final AdminUserRepository adminUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public AuthService(
            AdminUserRepository adminUserRepository,
            PasswordEncoder passwordEncoder,
            Clock clock
    ) {
        this.adminUserRepository = adminUserRepository;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public AdminUser authenticate(String username, String rawPassword, String clientIp) {
        LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.SECONDS);
        AdminUser admin = adminUserRepository.findByUsernameForUpdate(username).orElse(null);

        if (admin == null) {
            passwordEncoder.matches(rawPassword, DUMMY_BCRYPT_HASH);
            log.warn("관리자 로그인 실패 (미존재 계정): username={}, ip={}, at={}",
                    sanitizeForLog(username), sanitizeForLog(clientIp), now);
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }

        if (admin.isLocked(now)) {
            log.warn("관리자 로그인 차단 (계정 잠금 중): username={}, ip={}, lockedUntil={}",
                    admin.getUsername(), sanitizeForLog(clientIp), admin.getLockedUntil());
            throw new BusinessException(ErrorCode.ACCOUNT_LOCKED);
        }

        if (!passwordEncoder.matches(rawPassword, admin.getPasswordHash())) {
            admin.recordFailure(now, MAX_FAILED_ATTEMPTS, LOCK_DURATION);
            adminUserRepository.save(admin);
            log.warn("관리자 로그인 실패 (비밀번호 불일치): username={}, ip={}, failedCount={}, lockedUntil={}, at={}",
                    admin.getUsername(), sanitizeForLog(clientIp), admin.getFailedCount(), admin.getLockedUntil(), now);
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }

        admin.recordSuccess(now);
        adminUserRepository.save(admin);
        log.info("관리자 로그인 성공: username={}, ip={}, at={}",
                admin.getUsername(), sanitizeForLog(clientIp), now);
        return admin;
    }

    @Transactional(readOnly = true)
    public AdminUser getByUsername(String username) {
        return adminUserRepository.findByUsername(username)
                .orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHORIZED));
    }

    private String sanitizeForLog(String value) {
        if (value == null) {
            return "";
        }
        String cleaned = value.replaceAll("[\\r\\n\\t]", "_");
        return cleaned.length() > 64 ? cleaned.substring(0, 64) + "..." : cleaned;
    }
}
