package com.homelab.web.domain.project;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProjectRepository extends JpaRepository<Project, Long> {

    @EntityGraph(attributePaths = {"thumbnail"})
    @Query("""
            SELECT p FROM Project p
            WHERE p.visible = true
              AND (:type IS NULL OR p.type = :type)
            ORDER BY p.sortOrder ASC, p.id DESC
            """)
    Page<Project> findPublicProjects(@Param("type") ProjectType type, Pageable pageable);

    @EntityGraph(attributePaths = {"thumbnail"})
    @Query("""
            SELECT p FROM Project p
            WHERE (:type IS NULL OR p.type = :type)
            ORDER BY p.sortOrder ASC, p.id DESC
            """)
    Page<Project> findAdminProjects(@Param("type") ProjectType type, Pageable pageable);

    @EntityGraph(attributePaths = {"thumbnail"})
    List<Project> findByVisibleTrueAndFeaturedTrueOrderBySortOrderAscIdDesc(Pageable pageable);

    @EntityGraph(attributePaths = {"thumbnail"})
    Optional<Project> findBySlugAndVisibleTrue(String slug);

    @EntityGraph(attributePaths = {"thumbnail"})
    Optional<Project> findWithDetailsById(Long id);

    boolean existsBySlug(String slug);

    boolean existsBySlugAndIdNot(String slug, Long id);

    long countByVisibleTrue();

    List<Project> findByThumbnailId(Long thumbnailId);

    @Query("SELECT p.thumbnail.id, COUNT(p) FROM Project p WHERE p.thumbnail.id IN :mediaIds GROUP BY p.thumbnail.id")
    List<Object[]> countByThumbnailIds(@Param("mediaIds") List<Long> mediaIds);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Project p SET p.thumbnail = null WHERE p.thumbnail.id = :mediaId")
    int clearThumbnailByMediaId(@Param("mediaId") Long mediaId);

    List<Project> findTop5ByOrderByUpdatedAtDescIdDesc();

    @Modifying(clearAutomatically = false, flushAutomatically = true)
    @Query("UPDATE Project p SET p.viewCount = p.viewCount + 1, p.updatedAt = p.updatedAt WHERE p.id = :id")
    int incrementViewCount(@Param("id") Long id);

    @Query("SELECT COALESCE(SUM(p.viewCount), 0) FROM Project p WHERE p.visible = true")
    long sumVisibleViewCount();

    List<Project> findTop5ByVisibleTrueOrderByViewCountDescIdDesc();
}
