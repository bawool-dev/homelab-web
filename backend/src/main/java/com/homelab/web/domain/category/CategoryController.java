package com.homelab.web.domain.category;

import com.homelab.web.domain.category.dto.CategoryRequest;
import com.homelab.web.domain.category.dto.CategoryResponse;
import com.homelab.web.global.response.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class CategoryController {

    private final CategoryService categoryService;

    public CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping("/api/v1/categories")
    public ApiResponse<List<CategoryResponse>> getPublicCategories() {
        return ApiResponse.of(categoryService.getPublicCategories());
    }

    @GetMapping("/api/v1/admin/categories")
    public ApiResponse<List<CategoryResponse>> getAdminCategories() {
        return ApiResponse.of(categoryService.getAdminCategories());
    }

    @PostMapping("/api/v1/admin/categories")
    public ResponseEntity<ApiResponse<CategoryResponse>> create(@Valid @RequestBody CategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.of(categoryService.create(request)));
    }

    @PutMapping("/api/v1/admin/categories/{id}")
    public ApiResponse<CategoryResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody CategoryRequest request
    ) {
        return ApiResponse.of(categoryService.update(id, request));
    }

    @DeleteMapping("/api/v1/admin/categories/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        categoryService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
