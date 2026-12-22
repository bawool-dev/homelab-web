package com.homelab.web.domain.project;

import com.homelab.web.domain.category.Category;
import com.homelab.web.domain.category.CategoryRepository;
import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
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

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProjectAndDashboardIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void cleanState() {
        postRepository.deleteAll();
        projectRepository.deleteAll();
        jdbcTemplate.update("UPDATE admin_user SET failed_count = 0, locked_until = NULL");
    }

    @Test
    @DisplayName("대표 4개 중 상위 3개만 sort_order ASC, id DESC 순으로 Home에 노출되고 비공개는 제외된다 (FR-005, 014, 015)")
    void featuredOrderingAndVisibilityRules() throws Exception {
        // 비공개 + 대표(Home/목록/상세 모두 제외되어야 함)
        projectRepository.save(new Project(
                null, "비공개 대표", "hidden-featured", ProjectType.INFRA, "요약", "본문",
                List.of("Proxmox"), "단독", LocalDate.of(2026, 1, 1), null,
                null, null, true, false, 1
        ));

        // 공개 + 대표 4개 (순서: 30, 10, 20, 10(더 최신 id))
        projectRepository.save(new Project(
                null, "대표 30", "feat-30", ProjectType.DEV, "요약", "본문",
                List.of("Java"), "백엔드", LocalDate.of(2026, 2, 1), null,
                "https://github.com/example/a", null, true, true, 30
        ));
        projectRepository.save(new Project(
                null, "대표 10 구버전", "feat-10-old", ProjectType.INFRA, "요약", "본문",
                List.of("Docker"), "인프라", LocalDate.of(2026, 3, 1), null,
                null, null, true, true, 10
        ));
        projectRepository.save(new Project(
                null, "대표 20", "feat-20", ProjectType.DEV, "요약", "본문",
                List.of("React"), "프론트", LocalDate.of(2026, 4, 1), LocalDate.of(2026, 5, 1),
                null, "https://demo.example.com", true, true, 20
        ));
        projectRepository.save(new Project(
                null, "대표 10 신규", "feat-10-new", ProjectType.DEV, "요약", "본문",
                List.of("Spring Boot"), "단독", LocalDate.of(2026, 5, 1), null,
                null, null, true, true, 10
        ));

        // 1) Home 대표 프로젝트 + 실시간 서버 상태(내부 IP/세부 버전 비노출)
        mockMvc.perform(get("/api/v1/home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.featuredProjects.length()").value(3))
                .andExpect(jsonPath("$.data.featuredProjects[0].slug").value("feat-10-new"))
                .andExpect(jsonPath("$.data.featuredProjects[1].slug").value("feat-10-old"))
                .andExpect(jsonPath("$.data.featuredProjects[2].slug").value("feat-20"))
                .andExpect(jsonPath("$.data.serverStatus.uptimeSeconds").isNumber())
                .andExpect(jsonPath("$.data.serverStatus.deployedAt").isNotEmpty())
                .andExpect(jsonPath("$.data.serverStatus.aiStatus").value("STANDBY"));

        // 2) 비공개 프로젝트 상세 직접 접근 -> 404
        mockMvc.perform(get("/api/v1/projects/hidden-featured"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        // 3) 공개 목록 유형 필터 (?type=infra 대소문자 무시 -> feat-10-old 1건)
        mockMvc.perform(get("/api/v1/projects?type=infra"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].slug").value("feat-10-old"));

        // 4) 잘못된 type 쿼리 -> 400
        mockMvc.perform(get("/api/v1/projects?type=unknown"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("프로젝트 날짜 역전(endDate < startDate), 잘못된 URL, 중복 slug를 검증한다 (FR-024, NFR-009)")
    void projectValidationAndDuplicateSlug() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        String validReq = """
                {
                  "title": "홈랩 웹사이트",
                  "slug": "homelab-web",
                  "type": "DEV",
                  "summary": "개인 포트폴리오 및 기술 블로그",
                  "content": "# 아키텍처",
                  "techStack": ["Java 21", "Spring Boot 3"],
                  "startDate": "2026-12-01",
                  "endDate": "2026-12-31",
                  "githubUrl": "https://github.com/bawool-dev/homelab-web",
                  "featured": true,
                  "visible": true,
                  "sortOrder": 10
                }
                """;

        mockMvc.perform(post("/api/v1/admin/projects")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validReq))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.slug").value("homelab-web"));

        // 중복 slug -> 409
        mockMvc.perform(post("/api/v1/admin/projects")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validReq))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_RESOURCE"));

        // endDate < startDate -> 400
        String badDateReq = validReq
                .replace("homelab-web", "bad-date-proj")
                .replace("2026-12-31", "2026-11-01");
        mockMvc.perform(post("/api/v1/admin/projects")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badDateReq))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("endDate"));

        // 잘못된 URL 스킴(javascript:) -> 400
        String badUrlReq = validReq
                .replace("homelab-web", "bad-url-proj")
                .replace("https://github.com/bawool-dev/bad-url-proj", "javascript:alert(1)");
        mockMvc.perform(post("/api/v1/admin/projects")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badUrlReq))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("관리자 대시보드 집계 및 최근 수정 통합 5건과 공개 경로 쓰기 차단을 검증한다 (FR-018, FR-020)")
    void adminDashboardCountsAndPublicWriteProtection() throws Exception {
        Category cat = categoryRepository.findAllByOrderBySortOrderAscIdAsc().getFirst();
        LocalDateTime now = LocalDateTime.of(2026, 12, 7, 12, 0);

        postRepository.save(new Post(cat, null, "발행글1", "pub-1", "요약", "본문", PostStatus.PUBLISHED, now));
        postRepository.save(new Post(cat, null, "발행글2", "pub-2", "요약", "본문", PostStatus.PUBLISHED, now.plusMinutes(1)));
        postRepository.save(new Post(cat, null, "초안글1", "draft-1", "요약", "본문", PostStatus.DRAFT, now));

        projectRepository.save(new Project(
                null, "공개 프로젝트", "vis-proj", ProjectType.DEV, "요약", "본문",
                List.of("Java"), null, null, null, null, null, false, true, 100
        ));
        projectRepository.save(new Project(
                null, "비공개 프로젝트", "hid-proj", ProjectType.INFRA, "요약", "본문",
                List.of("Nginx"), null, null, null, null, null, false, false, 100
        ));

        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        mockMvc.perform(get("/api/v1/admin/dashboard")
                        .session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.counts.publishedPosts").value(2))
                .andExpect(jsonPath("$.data.counts.draftPosts").value(1))
                .andExpect(jsonPath("$.data.counts.totalProjects").value(2))
                .andExpect(jsonPath("$.data.counts.visibleProjects").value(1))
                .andExpect(jsonPath("$.data.recentUpdates.length()").value(5));

        // 비로그인 공개 API로 POST 시도 -> 차단 (403)
        mockMvc.perform(post("/api/v1/projects")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("공개 프로젝트 상세 조회로 view_count가 올라가도 updated_at 수정일은 변하지 않는다 (#1)")
    void viewingProjectPreservesUpdatedAt() throws Exception {
        Project saved = projectRepository.save(new Project(
                null, "조회수 프로젝트", "view-proj-updated-at", ProjectType.INFRA, "요약", "본문",
                List.of("Proxmox"), "단독", LocalDate.of(2026, 1, 1), null,
                null, null, false, true, 0
        ));

        LocalDateTime fixedUpdatedAt = LocalDateTime.of(2026, 1, 15, 9, 0, 0);
        jdbcTemplate.update("UPDATE project SET updated_at = ? WHERE id = ?", fixedUpdatedAt, saved.getId());

        mockMvc.perform(get("/api/v1/projects/view-proj-updated-at")
                        .header("X-Real-IP", "203.0.113.52"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.slug").value("view-proj-updated-at"));

        Project reloaded = projectRepository.findById(saved.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(1L);
        assertThat(reloaded.getUpdatedAt()).isEqualTo(fixedUpdatedAt);
    }
}
