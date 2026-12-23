package com.homelab.web.domain.post;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PostRepository extends JpaRepository<Post, Long> {

    @EntityGraph(attributePaths = {"category", "thumbnail"})
    @Query("""
            SELECT p FROM Post p
            WHERE p.status = com.homelab.web.domain.post.PostStatus.PUBLISHED
              AND (:categorySlug IS NULL OR p.category.slug = :categorySlug)
              AND (:keyword IS NULL
                   OR LOWER(p.title) LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '\\'
                   OR LOWER(COALESCE(p.summary, '')) LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '\\')
            ORDER BY p.publishedAt DESC, p.id DESC
            """)
    Page<Post> findPublicPosts(
            @Param("categorySlug") String categorySlug,
            @Param("keyword") String keyword,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"category", "thumbnail"})
    @Query("""
            SELECT p FROM Post p
            WHERE (:status IS NULL OR p.status = :status)
              AND (:categoryId IS NULL OR p.category.id = :categoryId)
              AND (:keyword IS NULL
                   OR LOWER(p.title) LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '\\'
                   OR LOWER(COALESCE(p.summary, '')) LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '\\')
            ORDER BY p.updatedAt DESC, p.id DESC
            """)
    Page<Post> findAdminPosts(
            @Param("status") PostStatus status,
            @Param("categoryId") Long categoryId,
            @Param("keyword") String keyword,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"category", "thumbnail"})
    Optional<Post> findBySlugAndStatus(String slug, PostStatus status);

    @EntityGraph(attributePaths = {"category", "thumbnail"})
    Optional<Post> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"category"})
    List<Post> findByStatusOrderByPublishedAtDescIdDesc(PostStatus status, Pageable pageable);

    @Query("""
            SELECT p FROM Post p
            WHERE p.status = com.homelab.web.domain.post.PostStatus.PUBLISHED
              AND (p.publishedAt < :publishedAt OR (p.publishedAt = :publishedAt AND p.id < :id))
            ORDER BY p.publishedAt DESC, p.id DESC
            """)
    List<Post> findPreviousPublished(
            @Param("publishedAt") LocalDateTime publishedAt,
            @Param("id") Long id,
            Pageable pageable
    );

    @Query("""
            SELECT p FROM Post p
            WHERE p.status = com.homelab.web.domain.post.PostStatus.PUBLISHED
              AND (p.publishedAt > :publishedAt OR (p.publishedAt = :publishedAt AND p.id > :id))
            ORDER BY p.publishedAt ASC, p.id ASC
            """)
    List<Post> findNextPublished(
            @Param("publishedAt") LocalDateTime publishedAt,
            @Param("id") Long id,
            Pageable pageable
    );

    boolean existsBySlug(String slug);

    boolean existsBySlugAndIdNot(String slug, Long id);

    boolean existsByCategoryId(Long categoryId);

    long countByStatus(PostStatus status);

    @Query("SELECT p.category.id, COUNT(p) FROM Post p WHERE p.status = :status GROUP BY p.category.id")
    List<Object[]> countGroupedByCategoryIdAndStatus(@Param("status") PostStatus status);

    @Query("SELECT p.category.id, COUNT(p) FROM Post p GROUP BY p.category.id")
    List<Object[]> countGroupedByCategoryId();

    List<Post> findByThumbnailId(Long thumbnailId);

    @Query("SELECT p.thumbnail.id, COUNT(p) FROM Post p WHERE p.thumbnail.id IN :mediaIds GROUP BY p.thumbnail.id")
    List<Object[]> countByThumbnailIds(@Param("mediaIds") List<Long> mediaIds);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Post p SET p.thumbnail = null WHERE p.thumbnail.id = :mediaId")
    int clearThumbnailByMediaId(@Param("mediaId") Long mediaId);

    List<Post> findTop5ByOrderByUpdatedAtDescIdDesc();

    @Modifying(clearAutomatically = false, flushAutomatically = true)
    @Query("UPDATE Post p SET p.viewCount = p.viewCount + 1, p.updatedAt = p.updatedAt WHERE p.id = :id")
    int incrementViewCount(@Param("id") Long id);

    @Query("SELECT COALESCE(SUM(p.viewCount), 0) FROM Post p WHERE p.status = com.homelab.web.domain.post.PostStatus.PUBLISHED")
    long sumPublishedViewCount();

    @EntityGraph(attributePaths = {"category"})
    List<Post> findTop5ByStatusOrderByViewCountDescIdDesc(PostStatus status);
}
