package com.homelab.web.domain.profile.dto;

import com.homelab.web.domain.profile.Profile;

import java.time.LocalDateTime;
import java.util.List;

public record ProfileResponse(
        String name,
        String headline,
        List<CoreCompetencyDto> coreCompetencies,
        String intro,
        String career,
        List<SkillGroupDto> skills,
        String email,
        String githubUrl,
        LocalDateTime updatedAt
) {

    public static ProfileResponse from(Profile profile) {
        return new ProfileResponse(
                profile.getName(),
                profile.getHeadline(),
                List.copyOf(profile.getCoreCompetencies()),
                profile.getIntro(),
                profile.getCareer(),
                List.copyOf(profile.getSkills()),
                profile.getEmail(),
                profile.getGithubUrl(),
                profile.getUpdatedAt()
        );
    }
}
