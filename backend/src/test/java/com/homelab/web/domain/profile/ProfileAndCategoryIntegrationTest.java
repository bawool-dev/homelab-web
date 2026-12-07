package com.homelab.web.domain.profile;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.support.TestAuthHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProfileAndCategoryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void resetAuthLock() {
        postRepository.deleteAll();
        jdbcTemplate.update("UPDATE admin_user SET failed_count = 0, locked_until = NULL");
    }

    @Test
    @DisplayName("프로필 수정 후 공개 /api/v1/profile 및 /api/v1/home에 즉시 반영된다 (FR-004, 007~009, 027)")
    void updateProfileReflectedInPublicEndpoints() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        String payload = """
                {
                  "name": "BW Engineer",
                  "headline": "Proxmox & Spring Boot 홈랩 운영자",
                  "coreCompetencies": [
                    {"title": "Backend", "description": "Spring Boot REST API"},
                    {"title": "Infra", "description": "Proxmox VE & Docker"}
                  ],
                  "intro": "## 자기소개\\n홈랩을 운영합니다.",
                  "career": "- 2024 ~ 현재 백엔드 개발",
                  "skills": [
                    {"category": "Backend", "items": ["Java 21", "Spring Boot 3"]},
                    {"category": "Infra", "items": ["Proxmox VE", "Nginx"]}
                  ],
                  "email": "bw@example.com",
                  "githubUrl": "https://github.com/bawool-dev"
                }
                """;

        mockMvc.perform(put("/api/v1/admin/profile")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("BW Engineer"))
                .andExpect(jsonPath("$.data.coreCompetencies.length()").value(2));

        mockMvc.perform(get("/api/v1/profile"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("bw@example.com"))
                .andExpect(jsonPath("$.data.githubUrl").value("https://github.com/bawool-dev"))
                .andExpect(jsonPath("$.data.skills[0].category").value("Backend"));

        mockMvc.perform(get("/api/v1/home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.profile.headline").value("Proxmox & Spring Boot 홈랩 운영자"))
                .andExpect(jsonPath("$.data.profile.coreCompetencies[1].title").value("Infra"));
    }

    @Test
    @DisplayName("프로필 이메일/URL 형식 오류 및 핵심 역량 개수(0개) 위반 시 400 VALIDATION_ERROR를 반환한다")
    void invalidProfileRejectedWith400() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        String invalidPayload = """
                {
                  "name": "BW",
                  "headline": "소개",
                  "coreCompetencies": [],
                  "intro": "intro",
                  "career": "career",
                  "skills": [],
                  "email": "not-an-email",
                  "githubUrl": "ftp://invalid-scheme.example"
                }
                """;

        mockMvc.perform(put("/api/v1/admin/profile")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors.length()").value(3));
    }

    @Test
    @DisplayName("카테고리 CRUD, 중복 409, 게시글 연결 카테고리 삭제 409 CATEGORY_IN_USE 검증 (FR-026)")
    void categoryCrudAndDeleteRestriction() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        // 1) 신규 카테고리 생성
        MvcResult createRes = mockMvc.perform(post("/api/v1/admin/categories")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"네트워크\",\"slug\":\"network\",\"sortOrder\":40}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.slug").value("network"))
                .andReturn();

        JsonNode created = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("data");
        long categoryId = created.get("id").asLong();

        // 2) 중복 slug 생성 시 409
        mockMvc.perform(post("/api/v1/admin/categories")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"네트워크2\",\"slug\":\"network\",\"sortOrder\":50}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_RESOURCE"));

        // 3) 게시글을 연결한 뒤 삭제 시도 -> 409 CATEGORY_IN_USE 차단
        String postBody = """
                {
                  "title": "방화벽 설정",
                  "slug": "firewall-setup",
                  "categoryId": %d,
                  "summary": "요약",
                  "content": "본문",
                  "status": "PUBLISHED"
                }
                """.formatted(categoryId);

        MvcResult postRes = mockMvc.perform(post("/api/v1/admin/posts")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(postBody))
                .andExpect(status().isCreated())
                .andReturn();
        long postId = objectMapper.readTree(postRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        mockMvc.perform(delete("/api/v1/admin/categories/" + categoryId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CATEGORY_IN_USE"));

        // 4) 게시글 삭제 후 카테고리 삭제 성공
        mockMvc.perform(delete("/api/v1/admin/posts/" + postId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/v1/admin/categories/" + categoryId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isNoContent());
    }
}
