package com.homelab.web.domain.media;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homelab.web.domain.category.CategoryRepository;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.project.ProjectRepository;
import com.homelab.web.support.TestAuthHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MediaIntegrationTest {

    private static final byte[] VALID_PNG_BYTES = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D
    };
    private static final byte[] VALID_WEBP_BYTES = new byte[]{
            'R', 'I', 'F', 'F', 0x24, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' '
    };

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private MediaRepository mediaRepository;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private LocalFileStorage localFileStorage;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void cleanState() {
        postRepository.deleteAll();
        projectRepository.deleteAll();
        mediaRepository.deleteAll();
        jdbcTemplate.update("UPDATE admin_user SET failed_count = 0, locked_until = NULL");
    }

    @Test
    @DisplayName("유효한 PNG/WEBP 업로드는 성공하고, 확장자 위조(fake.png) 및 허용 외 파일(.svg)은 400으로 차단한다 (FR-028)")
    void uploadValidationBlocksForgedAndDisallowedFiles() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        // 1) 정상 PNG 업로드
        MockMultipartFile validPng = new MockMultipartFile("file", "../sub/sample.png", "image/png", VALID_PNG_BYTES);
        MvcResult pngRes = mockMvc.perform(multipart("/api/v1/admin/media")
                        .file(validPng)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.originalName").value("sample.png"))
                .andExpect(jsonPath("$.data.contentType").value("image/png"))
                .andReturn();

        JsonNode pngNode = objectMapper.readTree(pngRes.getResponse().getContentAsString()).get("data");
        String publicUrl = pngNode.get("url").asText();
        assertThat(publicUrl).startsWith("/uploads/");

        // 정적 리소스 경로 조회 확인
        mockMvc.perform(get(publicUrl))
                .andExpect(status().isOk());

        // 2) 정상 WEBP 업로드
        MockMultipartFile validWebp = new MockMultipartFile("file", "diagram.webp", "image/webp", VALID_WEBP_BYTES);
        mockMvc.perform(multipart("/api/v1/admin/media")
                        .file(validWebp)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.contentType").value("image/webp"));

        // 3) 확장자 위조(내용은 스크립트 텍스트인데 파일명만 .png) -> 400 차단
        MockMultipartFile forgedPng = new MockMultipartFile(
                "file",
                "forged.png",
                "image/png",
                "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/v1/admin/media")
                        .file(forgedPng)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        // 4) 허용 외 확장자(.svg) -> 400 차단
        MockMultipartFile svgFile = new MockMultipartFile(
                "file",
                "vector.svg",
                "image/svg+xml",
                "<svg></svg>".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/v1/admin/media")
                        .file(svgFile)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("대표 이미지 사용 중 삭제 시 409 MEDIA_IN_USE 경고 -> ?force=true 확인 시 SET NULL 및 디스크 삭제 (FR-030)")
    void twoStepDeleteClearsThumbnailAndRemovesDiskFile() throws Exception {
        TestAuthHelper.AdminAuthContext auth = TestAuthHelper.loginAsAdmin(mockMvc);

        // 1) 이미지 업로드
        MockMultipartFile file = new MockMultipartFile("file", "thumb.png", "image/png", VALID_PNG_BYTES);
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/admin/media")
                        .file(file)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isCreated())
                .andReturn();
        long mediaId = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("data").get("id").asLong();
        Media savedMedia = mediaRepository.findById(mediaId).orElseThrow();
        Path diskFile = localFileStorage.resolveSafely(savedMedia.getFilePath());
        assertThat(Files.exists(diskFile)).isTrue();

        // 2) 게시글과 프로젝트의 대표 이미지로 지정
        Long categoryId = categoryRepository.findAllByOrderBySortOrderAscIdAsc().getFirst().getId();
        String postReq = """
                {
                  "title": "썸네일 테스트 글",
                  "slug": "thumb-test-post",
                  "categoryId": %d,
                  "summary": "요약",
                  "content": "본문",
                  "thumbnailId": %d,
                  "status": "PUBLISHED"
                }
                """.formatted(categoryId, mediaId);
        MvcResult postRes = mockMvc.perform(post("/api/v1/admin/posts")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(postReq))
                .andExpect(status().isCreated())
                .andReturn();
        long postId = objectMapper.readTree(postRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        String projectReq = """
                {
                  "title": "썸네일 테스트 프로젝트",
                  "slug": "thumb-test-project",
                  "type": "DEV",
                  "summary": "요약",
                  "content": "본문",
                  "techStack": ["Java"],
                  "thumbnailId": %d,
                  "featured": true,
                  "visible": true,
                  "sortOrder": 10
                }
                """.formatted(mediaId);
        MvcResult projRes = mockMvc.perform(post("/api/v1/admin/projects")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(projectReq))
                .andExpect(status().isCreated())
                .andReturn();
        long projectId = objectMapper.readTree(projRes.getResponse().getContentAsString()).get("data").get("id").asLong();

        // 3) 목록 조회 시 usageCount = 2, usedAsThumbnail = true 확인
        mockMvc.perform(get("/api/v1/admin/media")
                        .session(auth.session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].usedAsThumbnail").value(true))
                .andExpect(jsonPath("$.data[0].usageCount").value(2));

        // 4) 기본 DELETE 호출 -> 409 MEDIA_IN_USE + 참조 2건 반환
        mockMvc.perform(delete("/api/v1/admin/media/" + mediaId)
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("MEDIA_IN_USE"))
                .andExpect(jsonPath("$.errors.length()").value(2));

        assertThat(Files.exists(diskFile)).isTrue();

        // 5) 경고 모달 확인 후 ?force=true 삭제 -> 204, 참조 자동 NULL, 디스크 파일 삭제
        mockMvc.perform(delete("/api/v1/admin/media/" + mediaId + "?force=true")
                        .session(auth.session())
                        .cookie(auth.xsrfCookie())
                        .header("X-XSRF-TOKEN", auth.xsrfCookie().getValue()))
                .andExpect(status().isNoContent());

        assertThat(mediaRepository.findById(mediaId)).isEmpty();
        assertThat(postRepository.findWithDetailsById(postId).orElseThrow().getThumbnail()).isNull();
        assertThat(projectRepository.findWithDetailsById(projectId).orElseThrow().getThumbnail()).isNull();
        assertThat(Files.exists(diskFile)).isFalse();
    }
}
