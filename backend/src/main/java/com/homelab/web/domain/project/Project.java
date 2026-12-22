package com.homelab.web.domain.project;

import com.homelab.web.domain.media.Media;
import com.homelab.web.global.converter.StringListConverter;
import com.homelab.web.global.entity.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "project")
public class Project extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "thumbnail_id")
    private Media thumbnail;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "slug", nullable = false, unique = true, length = 150)
    private String slug;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 20)
    private ProjectType type;

    @Column(name = "summary", nullable = false, length = 500)
    private String summary;

    @Column(name = "content", nullable = false, columnDefinition = "MEDIUMTEXT")
    private String content;

    @Convert(converter = StringListConverter.class)
    @Column(name = "tech_stack", nullable = false, columnDefinition = "LONGTEXT")
    private List<String> techStack = new ArrayList<>();

    @Column(name = "role", length = 100)
    private String role;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "github_url", length = 500)
    private String githubUrl;

    @Column(name = "demo_url", length = 500)
    private String demoUrl;

    @Column(name = "featured", nullable = false)
    private boolean featured;

    @Column(name = "visible", nullable = false)
    private boolean visible;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 100;

    @Column(name = "view_count", nullable = false)
    private long viewCount = 0L;

    protected Project() {
    }

    public Project(
            Media thumbnail,
            String title,
            String slug,
            ProjectType type,
            String summary,
            String content,
            List<String> techStack,
            String role,
            LocalDate startDate,
            LocalDate endDate,
            String githubUrl,
            String demoUrl,
            boolean featured,
            boolean visible,
            int sortOrder
    ) {
        this.thumbnail = thumbnail;
        this.title = title;
        this.slug = slug;
        this.type = type;
        this.summary = summary;
        this.content = content;
        this.techStack = new ArrayList<>(techStack);
        this.role = role;
        this.startDate = startDate;
        this.endDate = endDate;
        this.githubUrl = githubUrl;
        this.demoUrl = demoUrl;
        this.featured = featured;
        this.visible = visible;
        this.sortOrder = sortOrder;
    }

    public void update(
            Media thumbnail,
            String title,
            String slug,
            ProjectType type,
            String summary,
            String content,
            List<String> techStack,
            String role,
            LocalDate startDate,
            LocalDate endDate,
            String githubUrl,
            String demoUrl,
            boolean featured,
            boolean visible,
            int sortOrder
    ) {
        this.thumbnail = thumbnail;
        this.title = title;
        this.slug = slug;
        this.type = type;
        this.summary = summary;
        this.content = content;
        this.techStack = new ArrayList<>(techStack);
        this.role = role;
        this.startDate = startDate;
        this.endDate = endDate;
        this.githubUrl = githubUrl;
        this.demoUrl = demoUrl;
        this.featured = featured;
        this.visible = visible;
        this.sortOrder = sortOrder;
    }

    public Long getId() {
        return id;
    }

    public Media getThumbnail() {
        return thumbnail;
    }

    public String getTitle() {
        return title;
    }

    public String getSlug() {
        return slug;
    }

    public ProjectType getType() {
        return type;
    }

    public String getSummary() {
        return summary;
    }

    public String getContent() {
        return content;
    }

    public List<String> getTechStack() {
        return techStack;
    }

    public String getRole() {
        return role;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public String getGithubUrl() {
        return githubUrl;
    }

    public String getDemoUrl() {
        return demoUrl;
    }

    public boolean isFeatured() {
        return featured;
    }

    public boolean isVisible() {
        return visible;
    }

    public int getSortOrder() {
        return sortOrder;
    }

    public long getViewCount() {
        return viewCount;
    }
}
