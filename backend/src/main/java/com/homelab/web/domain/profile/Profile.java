package com.homelab.web.domain.profile;

import com.homelab.web.domain.profile.dto.CoreCompetencyDto;
import com.homelab.web.domain.profile.dto.SkillGroupDto;
import com.homelab.web.global.converter.CoreCompetencyListConverter;
import com.homelab.web.global.converter.SkillGroupListConverter;
import com.homelab.web.global.entity.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "profile")
public class Profile extends BaseTimeEntity {

    public static final Long SINGLETON_ID = 1L;

    @Id
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "headline", nullable = false, length = 255)
    private String headline;

    @Convert(converter = CoreCompetencyListConverter.class)
    @Column(name = "core_competencies", nullable = false, columnDefinition = "LONGTEXT")
    private List<CoreCompetencyDto> coreCompetencies = new ArrayList<>();

    @Column(name = "intro", nullable = false, columnDefinition = "TEXT")
    private String intro;

    @Column(name = "career", nullable = false, columnDefinition = "TEXT")
    private String career;

    @Convert(converter = SkillGroupListConverter.class)
    @Column(name = "skills", nullable = false, columnDefinition = "LONGTEXT")
    private List<SkillGroupDto> skills = new ArrayList<>();

    @Column(name = "email", length = 255)
    private String email;

    @Column(name = "github_url", length = 500)
    private String githubUrl;

    protected Profile() {
    }

    public void update(
            String name,
            String headline,
            List<CoreCompetencyDto> coreCompetencies,
            String intro,
            String career,
            List<SkillGroupDto> skills,
            String email,
            String githubUrl
    ) {
        this.name = name;
        this.headline = headline;
        this.coreCompetencies = new ArrayList<>(coreCompetencies);
        this.intro = intro;
        this.career = career;
        this.skills = new ArrayList<>(skills);
        this.email = email;
        this.githubUrl = githubUrl;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getHeadline() {
        return headline;
    }

    public List<CoreCompetencyDto> getCoreCompetencies() {
        return coreCompetencies;
    }

    public String getIntro() {
        return intro;
    }

    public String getCareer() {
        return career;
    }

    public List<SkillGroupDto> getSkills() {
        return skills;
    }

    public String getEmail() {
        return email;
    }

    public String getGithubUrl() {
        return githubUrl;
    }
}
