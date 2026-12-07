package com.homelab.web.domain.profile;

import com.homelab.web.domain.profile.dto.ProfileResponse;
import com.homelab.web.domain.profile.dto.ProfileUpdateRequest;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProfileService {

    private final ProfileRepository profileRepository;

    public ProfileService(ProfileRepository profileRepository) {
        this.profileRepository = profileRepository;
    }

    @Transactional(readOnly = true)
    public Profile getEntity() {
        return profileRepository.findById(Profile.SINGLETON_ID)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "프로필 정보를 찾을 수 없습니다."));
    }

    @Transactional(readOnly = true)
    public ProfileResponse getProfile() {
        return ProfileResponse.from(getEntity());
    }

    @Transactional
    public ProfileResponse updateProfile(ProfileUpdateRequest request) {
        Profile profile = getEntity();
        profile.update(
                request.name().trim(),
                request.headline().trim(),
                request.coreCompetencies(),
                request.intro(),
                request.career(),
                request.skills(),
                request.email(),
                request.githubUrl()
        );
        return ProfileResponse.from(profileRepository.save(profile));
    }
}
