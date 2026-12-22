package com.homelab.web.domain.post;

import com.homelab.web.domain.category.Category;
import com.homelab.web.domain.media.Media;
import com.homelab.web.global.entity.BaseTimeEntity;
import jakarta.persistence.Column;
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

import java.time.LocalDateTime;

@Entity
@Table(name = "post")
public class Post extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "thumbnail_id")
    private Media thumbnail;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "slug", nullable = false, unique = true, length = 150)
    private String slug;

    @Column(name = "summary", length = 500)
    private String summary;

    @Column(name = "content", nullable = false, columnDefinition = "MEDIUMTEXT")
    private String content;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private PostStatus status = PostStatus.DRAFT;

    @Column(name = "published_at")
    private LocalDateTime publishedAt;

    @Column(name = "view_count", nullable = false)
    private long viewCount = 0L;

    protected Post() {
    }

    public Post(
            Category category,
            Media thumbnail,
            String title,
            String slug,
            String summary,
            String content,
            PostStatus status,
            LocalDateTime now
    ) {
        this.category = category;
        this.thumbnail = thumbnail;
        this.title = title;
        this.slug = slug;
        this.summary = summary;
        this.content = content;
        this.status = status;
        if (status == PostStatus.PUBLISHED) {
            this.publishedAt = now;
        }
    }

    public void update(
            Category category,
            Media thumbnail,
            String title,
            String slug,
            String summary,
            String content,
            PostStatus status,
            LocalDateTime now
    ) {
        this.category = category;
        this.thumbnail = thumbnail;
        this.title = title;
        this.slug = slug;
        this.summary = summary;
        this.content = content;
        this.status = status;
        // FR-023: 처음 발행 시 published_at 기록, 재발행 시 최초 시각 유지
        if (status == PostStatus.PUBLISHED && this.publishedAt == null) {
            this.publishedAt = now;
        }
    }

    public Long getId() {
        return id;
    }

    public Category getCategory() {
        return category;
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

    public String getSummary() {
        return summary;
    }

    public String getContent() {
        return content;
    }

    public PostStatus getStatus() {
        return status;
    }

    public LocalDateTime getPublishedAt() {
        return publishedAt;
    }

    public long getViewCount() {
        return viewCount;
    }
}
