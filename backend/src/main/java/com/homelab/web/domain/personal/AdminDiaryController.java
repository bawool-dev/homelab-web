package com.homelab.web.domain.personal;

import com.homelab.web.domain.personal.dto.DiaryRequest;
import com.homelab.web.domain.personal.dto.DiaryResponse;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/diary")
public class AdminDiaryController {

    private final DiaryService diaryService;

    public AdminDiaryController(DiaryService diaryService) {
        this.diaryService = diaryService;
    }

    @GetMapping
    public ApiResponse<List<DiaryResponse>> list(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) String q
    ) {
        return ApiResponse.of(diaryService.list(month, q));
    }

    @GetMapping("/{id}")
    public ApiResponse<DiaryResponse> get(@PathVariable Long id) {
        return ApiResponse.of(diaryService.get(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<DiaryResponse>> create(@Valid @RequestBody DiaryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.of(diaryService.create(request)));
    }

    @PutMapping("/{id}")
    public ApiResponse<DiaryResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody DiaryRequest request
    ) {
        return ApiResponse.of(diaryService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        diaryService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
