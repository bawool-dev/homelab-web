package com.homelab.web.domain.project;

import com.homelab.web.domain.project.dto.ProjectDetailResponse;
import com.homelab.web.domain.project.dto.ProjectSummaryResponse;
import com.homelab.web.global.response.ApiResponse;
import com.homelab.web.global.response.PageResponse;
import com.homelab.web.global.web.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/projects")
public class PublicProjectEndpoint {

    private final ProjectService projectService;

    public PublicProjectEndpoint(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    public PageResponse<ProjectSummaryResponse> fetchVisibleList(
            @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return projectService.listPublic(type, page, size);
    }

    @GetMapping("/{slug}")
    public ApiResponse<ProjectDetailResponse> fetchVisibleDetail(
            @PathVariable String slug,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.of(projectService.getPublicBySlug(slug, ClientIpResolver.resolve(httpRequest)));
    }
}
