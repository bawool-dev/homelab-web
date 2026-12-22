package com.homelab.web.domain.home;

import com.homelab.web.domain.category.Category;
import com.homelab.web.domain.category.CategoryRepository;
import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectRepository;
import com.homelab.web.domain.project.ProjectType;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SitemapIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private Clock clock;

    @Test
    @DisplayName("GET /sitemap.xml은 발행된 글과 공개 프로젝트만 포함하고 초안·비공개·관리자 경로는 제외한다")
    void sitemapIncludesOnlyPublishedPostsAndVisibleProjects() throws Exception {
        Category category = categoryRepository.findAllByOrderBySortOrderAscIdAsc().getFirst();
        LocalDateTime now = LocalDateTime.now(clock);

        Post publishedPost = postRepository.save(new Post(
                category,
                null,
                "사이트맵 공개 게시글",
                "sitemap-published-post",
                "공개 요약",
                "## 본문\n공개 내용",
                PostStatus.PUBLISHED,
                now
        ));
        Post draftPost = postRepository.save(new Post(
                category,
                null,
                "사이트맵 초안 게시글",
                "sitemap-draft-post",
                "초안 요약",
                "## 초안\n비공개 초안",
                PostStatus.DRAFT,
                now
        ));
        Project visibleProject = projectRepository.save(new Project(
                null,
                "사이트맵 공개 프로젝트",
                "sitemap-visible-project",
                ProjectType.INFRA,
                "공개 프로젝트 요약",
                "## 아키텍처\n공개 내용",
                List.of("Docker", "Nginx"),
                "단독 개발",
                LocalDate.of(2026, 1, 1),
                null,
                null,
                null,
                true,
                true,
                10
        ));
        Project hiddenProject = projectRepository.save(new Project(
                null,
                "사이트맵 비공개 프로젝트",
                "sitemap-hidden-project",
                ProjectType.DEV,
                "비공개 프로젝트 요약",
                "## 내부\n비공개 내용",
                List.of("Spring"),
                "단독 개발",
                LocalDate.of(2026, 1, 1),
                null,
                null,
                null,
                false,
                false,
                20
        ));

        try {
            MvcResult result = mockMvc.perform(get("/sitemap.xml"))
                    .andExpect(status().isOk())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_XML))
                    .andReturn();

            String xml = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
            assertThat(xml).contains("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">");
            assertThat(xml).contains("/about</loc>");
            assertThat(xml).contains("/lab</loc>");
            assertThat(xml).contains("/projects</loc>");
            assertThat(xml).contains("/lab/sitemap-published-post</loc>");
            assertThat(xml).contains("/projects/sitemap-visible-project</loc>");

            assertThat(xml).doesNotContain("sitemap-draft-post");
            assertThat(xml).doesNotContain("sitemap-hidden-project");
            assertThat(xml).doesNotContain("/admin");
        } finally {
            postRepository.deleteById(publishedPost.getId());
            postRepository.deleteById(draftPost.getId());
            projectRepository.deleteById(visibleProject.getId());
            projectRepository.deleteById(hiddenProject.getId());
        }
    }
}
