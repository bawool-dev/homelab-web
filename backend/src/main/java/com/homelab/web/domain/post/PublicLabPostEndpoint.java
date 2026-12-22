package com.homelab.web.domain.post;

import com.homelab.web.domain.post.dto.PostDetailResponse;
import com.homelab.web.domain.post.dto.PostSummaryResponse;
import com.homelab.web.global.response.ApiResponse;
import com.homelab.web.global.response.PageResponse;
import com.homelab.web.global.web.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/posts")
public class PublicLabPostEndpoint {

    private final PostService postService;

    public PublicLabPostEndpoint(PostService postService) {
        this.postService = postService;
    }

    @GetMapping
    public PageResponse<PostSummaryResponse> fetchPublishedList(
            @RequestParam(name = "category", required = false) String categorySlug,
            @RequestParam(name = "q", required = false) String keyword,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return postService.listPublic(categorySlug, keyword, page, size);
    }

    @GetMapping("/{slug}")
    public ApiResponse<PostDetailResponse> fetchPublishedDetail(
            @PathVariable String slug,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.of(postService.getPublicBySlug(slug, ClientIpResolver.resolve(httpRequest)));
    }
}
