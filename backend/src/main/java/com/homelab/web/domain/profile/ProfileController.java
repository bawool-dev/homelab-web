package com.homelab.web.domain.profile;

import com.homelab.web.domain.profile.dto.ProfileResponse;
import com.homelab.web.domain.profile.dto.ProfileUpdateRequest;
import com.homelab.web.global.response.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping("/api/v1/profile")
    public ApiResponse<ProfileResponse> getPublicProfile() {
        return ApiResponse.of(profileService.getProfile());
    }

    @GetMapping("/api/v1/admin/profile")
    public ApiResponse<ProfileResponse> getAdminProfile() {
        return ApiResponse.of(profileService.getProfile());
    }

    @PutMapping("/api/v1/admin/profile")
    public ApiResponse<ProfileResponse> updateProfile(@Valid @RequestBody ProfileUpdateRequest request) {
        return ApiResponse.of(profileService.updateProfile(request));
    }
}
