package com.homelab.web.domain.auth;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Clock;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthIntegrationTest {

    private static final String TEST_USERNAME = "testadmin";
    private static final String TEST_PASSWORD = "TestPassword123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AdminUserRepository adminUserRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private Clock clock;

    @BeforeEach
    void resetAdminLockState() {
        jdbcTemplate.update(
                "UPDATE admin_user SET failed_count = 0, locked_until = NULL WHERE username = ?",
                TEST_USERNAME
        );
    }

    @Test
    @DisplayName("초기 부트스트랩 관리자 계정은 BCrypt 해시로만 저장된다 (NFR-001)")
    void bootstrapAdminUsesBcryptHash() {
        AdminUser admin = adminUserRepository.findByUsername(TEST_USERNAME).orElseThrow();
        assertThat(admin.getPasswordHash()).startsWith("$2");
        assertThat(admin.getPasswordHash()).doesNotContain(TEST_PASSWORD);
    }

    @Test
    @DisplayName("CSRF 쿠키 발급 -> 로그인 -> /me 조회 -> 로그아웃 -> /me 401 차단 (FR-016~018, NFR-002)")
    void fullAuthSessionLifecycle() throws Exception {
        Cookie xsrfCookie = fetchCsrfCookie();

        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + TEST_USERNAME + "\",\"password\":\"" + TEST_PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value(TEST_USERNAME))
                .andExpect(jsonPath("$.data.lastLoginAt").isNotEmpty())
                .andReturn();

        MockHttpSession session = (MockHttpSession) loginResult.getRequest().getSession(false);
        assertThat(session).isNotNull();

        mockMvc.perform(get("/api/v1/auth/me").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value(TEST_USERNAME));

        mockMvc.perform(post("/api/v1/auth/logout")
                        .session(session)
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue()))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("JSESSIONID", 0));

        mockMvc.perform(get("/api/v1/auth/me").session(session))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    @DisplayName("존재하지 않는 아이디와 틀린 비밀번호 모두 동일한 401 오류 메시지를 반환한다 (FR-016)")
    void wrongUsernameAndWrongPasswordReturnSameMessage() throws Exception {
        Cookie xsrfCookie = fetchCsrfCookie();

        mockMvc.perform(post("/api/v1/auth/login")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"unknown\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(jsonPath("$.message").value("아이디 또는 비밀번호가 올바르지 않습니다."));

        mockMvc.perform(post("/api/v1/auth/login")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + TEST_USERNAME + "\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(jsonPath("$.message").value("아이디 또는 비밀번호가 올바르지 않습니다."));
    }

    @Test
    @DisplayName("5회 연속 실패 시 10분 잠금(423)되고 잠금 해제 후 정상 로그인된다 (FR-019)")
    void fiveConsecutiveFailuresLockAccountForTenMinutes() throws Exception {
        Cookie xsrfCookie = fetchCsrfCookie();

        for (int i = 1; i <= 5; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .cookie(xsrfCookie)
                            .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"username\":\"" + TEST_USERNAME + "\",\"password\":\"wrong-" + i + "\"}"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        }

        AdminUser lockedAdmin = adminUserRepository.findByUsername(TEST_USERNAME).orElseThrow();
        assertThat(lockedAdmin.getFailedCount()).isEqualTo(5);
        assertThat(lockedAdmin.getLockedUntil()).isAfter(LocalDateTime.now(clock).plusMinutes(9));

        // 5회 실패 직후 올바른 비밀번호로 시도해도 423 ACCOUNT_LOCKED 차단
        mockMvc.perform(post("/api/v1/auth/login")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + TEST_USERNAME + "\",\"password\":\"" + TEST_PASSWORD + "\"}"))
                .andExpect(status().isLocked())
                .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"));

        // 10분 경과 시뮬레이션 후 올바른 비밀번호 로그인 성공 및 failed_count 초기화
        jdbcTemplate.update(
                "UPDATE admin_user SET locked_until = ? WHERE username = ?",
                LocalDateTime.now(clock).minusSeconds(1),
                TEST_USERNAME
        );

        mockMvc.perform(post("/api/v1/auth/login")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + TEST_USERNAME + "\",\"password\":\"" + TEST_PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value(TEST_USERNAME));

        AdminUser unlockedAdmin = adminUserRepository.findByUsername(TEST_USERNAME).orElseThrow();
        assertThat(unlockedAdmin.getFailedCount()).isZero();
        assertThat(unlockedAdmin.getLockedUntil()).isNull();
    }

    @Test
    @DisplayName("로그인 필수값 누락 시 400 VALIDATION_ERROR와 필드별 오류를 반환한다 (NFR-009)")
    void blankLoginFieldsReturnValidationError() throws Exception {
        Cookie xsrfCookie = fetchCsrfCookie();

        mockMvc.perform(post("/api/v1/auth/login")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors.length()").value(2));
    }

    private Cookie fetchCsrfCookie() throws Exception {
        MvcResult csrfResult = mockMvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isNoContent())
                .andReturn();
        Cookie xsrfCookie = csrfResult.getResponse().getCookie("XSRF-TOKEN");
        assertThat(xsrfCookie).isNotNull();
        return xsrfCookie;
    }
}
