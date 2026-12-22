package com.homelab.web.domain.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homelab.web.domain.category.Category;
import com.homelab.web.domain.category.CategoryRepository;
import com.homelab.web.support.TestAuthHelper;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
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

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PostIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private List<Category> categories;

    @BeforeEach
    void setup() {
        postRepository.deleteAll();
        jdbcTemplate.update("UPDATE admin_user SET failed_count = 0, locked_until = NULL");
        categories = categoryRepository.findAllByOrderBySortOrderAscIdAsc();
    }

    @Test
    @DisplayName("초안 비노출(404) -> 발행 노출 -> 초안 전환 후 재발행해도 최초 publishedAt이 유지된다 (FR-010, 012, 021~023)")
    void draftVisibilityAndOriginalPublishedAtPreservation() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);
        long categoryId = categories.getFirst().getId();

        // 1) 초안(DRAFT) 등록
        String draftPayload = """
                {
                  "title": "Proxmox 초기 구축기",
                  "slug": "proxmox-init",
                  "categoryId": %d,
                  "summary": "Ubuntu VM 생성 정리",
                  "content": "# 시작\\n본문입니다.",
                  "status": "DRAFT"
                }
                """.formatted(categoryId);

        MvcResult createRes = mockMvc.perform(post("/api/v1/admin/posts")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(draftPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("DRAFT"))
                .andExpect(jsonPath("$.data.publishedAt").isEmpty())
                .andReturn();

        long postId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        // 2) 초안은 공개 목록·상세·Home 모두 비노출 (직접 상세 URL은 404)
        mockMvc.perform(get("/api/v1/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(get("/api/v1/posts/proxmox-init"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));

        mockMvc.perform(get("/api/v1/home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.latestPosts.length()").value(0));

        // 3) 발행(PUBLISHED) 전환 -> 최초 publishedAt 기록 및 공개 노출
        String publishPayload = draftPayload.replace("\"DRAFT\"", "\"PUBLISHED\"");
        MvcResult pubRes = mockMvc.perform(put("/api/v1/admin/posts/" + postId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(publishPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.publishedAt").isNotEmpty())
                .andReturn();

        String firstPublishedAt = objectMapper.readTree(pubRes.getResponse().getContentAsString())
                .get("data").get("publishedAt").asText();

        mockMvc.perform(get("/api/v1/posts/proxmox-init"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Proxmox 초기 구축기"));

        mockMvc.perform(get("/api/v1/home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.latestPosts[0].slug").value("proxmox-init"));

        // 4) 초안으로 내렸다가 다시 발행해도 최초 publishedAt 유지
        mockMvc.perform(put("/api/v1/admin/posts/" + postId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(draftPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.publishedAt").value(firstPublishedAt));

        MvcResult repubRes = mockMvc.perform(put("/api/v1/admin/posts/" + postId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(publishPayload))
                .andExpect(status().isOk())
                .andReturn();

        String secondPublishedAt = objectMapper.readTree(repubRes.getResponse().getContentAsString())
                .get("data").get("publishedAt").asText();
        assertThat(secondPublishedAt).isEqualTo(firstPublishedAt);
    }

    @Test
    @DisplayName("11건 페이징(10+1), 카테고리 필터, 검색/SQLi 방어, 이전/다음 글, N+1 방지 검증 (FR-010~013, NFR-003, 012)")
    void paginationSearchAdjacentAndNoNPlusOne() throws Exception {
        Category cat1 = categories.get(0); // homelab
        Category cat2 = categories.get(1); // tech-docs
        LocalDateTime baseTime = LocalDateTime.of(2026, 12, 1, 10, 0);

        for (int i = 1; i <= 11; i++) {
            Category cat = (i % 2 == 1) ? cat1 : cat2;
            postRepository.save(new Post(
                    cat,
                    null,
                    i == 6 ? "Nginx HTTPS 자동 갱신 정리" : "홈랩 테스트 글 " + i,
                    "post-" + i,
                    i == 6 ? "certbot cron 설정 요약" : "일반 요약 " + i,
                    "본문 " + i,
                    PostStatus.PUBLISHED,
                    baseTime.plusHours(i)
            ));
        }

        // 1) 1페이지 10건, 2페이지 1건 + N+1 방지 확인 (SQL 수 <= 2: 목록 1 + 카운트 1)
        Statistics stats = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        stats.clear();

        mockMvc.perform(get("/api/v1/posts?page=1&size=10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(10))
                .andExpect(jsonPath("$.data[0].slug").value("post-11"))
                .andExpect(jsonPath("$.page.page").value(1))
                .andExpect(jsonPath("$.page.totalElements").value(11))
                .andExpect(jsonPath("$.page.totalPages").value(2))
                .andExpect(jsonPath("$.page.hasNext").value(true))
                .andExpect(jsonPath("$.page.hasPrevious").value(false));

        assertThat(stats.getPrepareStatementCount()).isLessThanOrEqualTo(2L);

        mockMvc.perform(get("/api/v1/posts?page=2&size=10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].slug").value("post-1"))
                .andExpect(jsonPath("$.page.hasNext").value(false))
                .andExpect(jsonPath("$.page.hasPrevious").value(true));

        // 2) 카테고리 필터 (?category=homelab -> 홀수 6건)
        mockMvc.perform(get("/api/v1/posts?category=" + cat1.getSlug()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(6));

        // 3) 키워드 검색 (?q=certbot -> 1건) & SQL 인젝션 입력 (' OR 1=1 -- -> 0건)
        mockMvc.perform(get("/api/v1/posts").param("q", "certbot"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].slug").value("post-6"));

        mockMvc.perform(get("/api/v1/posts").param("q", "' OR 1=1 --"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        // 4) 이전/다음 글 정확성 (post-6 기준: 이전=post-5, 다음=post-7)
        mockMvc.perform(get("/api/v1/posts/post-6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.previousPost.slug").value("post-5"))
                .andExpect(jsonPath("$.data.nextPost.slug").value("post-7"));

        // 5) Home 최신 글은 5건 이하 (post-11 ~ post-7)
        mockMvc.perform(get("/api/v1/home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.latestPosts.length()").value(5))
                .andExpect(jsonPath("$.data.latestPosts[0].slug").value("post-11"));
    }

    @Test
    @DisplayName("중복 slug 409 DUPLICATE_RESOURCE 및 잘못된 slug 형식 400 VALIDATION_ERROR를 반환한다")
    void duplicateAndInvalidSlugRejected() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);
        long categoryId = categories.getFirst().getId();

        String validReq = """
                {
                  "title": "첫 글",
                  "slug": "dup-slug",
                  "categoryId": %d,
                  "content": "본문",
                  "status": "DRAFT"
                }
                """.formatted(categoryId);

        mockMvc.perform(post("/api/v1/admin/posts")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validReq))
                .andExpect(status().isCreated());

        // 중복 slug -> 409
        mockMvc.perform(post("/api/v1/admin/posts")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validReq))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_RESOURCE"));

        // 잘못된 slug (대문자/언더바) -> 400
        String badSlugReq = validReq.replace("dup-slug", "Invalid_Slug!");
        mockMvc.perform(post("/api/v1/admin/posts")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badSlugReq))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("공개 게시글 상세 조회로 view_count가 올라가도 updated_at 수정일은 변하지 않는다 (#1)")
    void viewingPostPreservesUpdatedAt() throws Exception {
        Category cat = categories.getFirst();
        LocalDateTime publishedAt = LocalDateTime.of(2026, 1, 15, 9, 0, 0);
        Post saved = postRepository.save(new Post(
                cat, null, "조회수 수정일 테스트", "view-preserves-updated-at",
                "요약", "본문", PostStatus.PUBLISHED, publishedAt
        ));

        LocalDateTime fixedUpdatedAt = LocalDateTime.of(2026, 1, 15, 9, 0, 0);
        jdbcTemplate.update("UPDATE post SET updated_at = ? WHERE id = ?", fixedUpdatedAt, saved.getId());

        mockMvc.perform(get("/api/v1/posts/view-preserves-updated-at")
                        .header("X-Real-IP", "203.0.113.51"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.slug").value("view-preserves-updated-at"));

        Post reloaded = postRepository.findById(saved.getId()).orElseThrow();
        assertThat(reloaded.getViewCount()).isEqualTo(1L);
        assertThat(reloaded.getUpdatedAt()).isEqualTo(fixedUpdatedAt);
    }
}
