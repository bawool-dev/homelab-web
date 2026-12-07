package com.homelab.web.domain.post;

import com.homelab.web.domain.post.dto.PostDetailResponse;
import com.homelab.web.domain.post.dto.PostSaveRequest;
import com.homelab.web.domain.post.dto.PostSummaryResponse;
import com.homelab.web.global.response.ApiResponse;
import com.homelab.web.global.response.PageResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/posts")
public class AdminLabPostEndpoint {

    private final PostService postService;

    public AdminLabPostEndpoint(PostService postService) {
        this.postService = postService;
    }

    @GetMapping
    public PageResponse<PostSummaryResponse> fetchAllForAdmin(
            @RequestParam(required = false) PostStatus status,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(name = "q", required = false) String keyword,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return postService.listAdmin(status, categoryId, keyword, page, size);
    }

    @GetMapping("/{id}")
    public ApiResponse<PostDetailResponse> fetchOneForEdit(@PathVariable Long id) {
        return ApiResponse.of(postService.getAdminById(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<PostDetailResponse>> registerPost(@Valid @RequestBody PostSaveRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.of(postService.create(body)));
    }

    @PutMapping("/{id}")
    public ApiResponse<PostDetailResponse> modifyPost(
            @PathVariable Long id,
            @Valid @RequestBody PostSaveRequest body
    ) {
        return ApiResponse.of(postService.update(id, body));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> removePost(@PathVariable Long id) {
        postService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
