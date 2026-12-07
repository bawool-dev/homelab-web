package com.homelab.web.domain.project;

import com.homelab.web.domain.project.dto.ProjectDetailResponse;
import com.homelab.web.domain.project.dto.ProjectSaveRequest;
import com.homelab.web.domain.project.dto.ProjectSummaryResponse;
import com.homelab.web.global.response.ApiResponse;
import com.homelab.web.global.response.PageResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/projects")
public class AdminProjectEndpoint {

    private final ProjectService projectService;

    public AdminProjectEndpoint(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    public PageResponse<ProjectSummaryResponse> fetchAllForAdmin(
            @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return projectService.listAdmin(type, page, size);
    }

    @GetMapping("/{id}")
    public ApiResponse<ProjectDetailResponse> fetchOneForEdit(@PathVariable Long id) {
        return ApiResponse.of(projectService.getAdminById(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ProjectDetailResponse>> registerProject(@Valid @RequestBody ProjectSaveRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.of(projectService.create(body)));
    }

    @PutMapping("/{id}")
    public ApiResponse<ProjectDetailResponse> modifyProject(
            @PathVariable Long id,
            @Valid @RequestBody ProjectSaveRequest body
    ) {
        return ApiResponse.of(projectService.update(id, body));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> removeProject(@PathVariable Long id) {
        projectService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
