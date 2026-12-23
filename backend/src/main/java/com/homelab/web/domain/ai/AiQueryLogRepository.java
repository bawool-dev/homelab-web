package com.homelab.web.domain.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

public interface AiQueryLogRepository extends JpaRepository<AiQueryLog, Long> {

    List<AiQueryLog> findTop30ByOrderByIdDesc();

    long countByCreatedAtGreaterThanEqual(LocalDateTime startOfDay);

    long countByStatus(String status);

    long countByFeedback(String feedback);

    @Query("SELECT l.buddyId, COUNT(l) FROM AiQueryLog l GROUP BY l.buddyId")
    List<Object[]> countGroupedByBuddy();

    @Query("""
            SELECT l.modelName,
                   COUNT(l),
                   SUM(CASE WHEN l.status = 'SUCCESS' THEN 1 ELSE 0 END),
                   SUM(CASE WHEN l.status <> 'SUCCESS' THEN 1 ELSE 0 END),
                   COALESCE(AVG(CASE WHEN l.status = 'SUCCESS' THEN l.latencyMs ELSE NULL END), 0),
                   SUM(CASE WHEN l.feedback = 'UP' THEN 1 ELSE 0 END),
                   SUM(CASE WHEN l.feedback = 'DOWN' THEN 1 ELSE 0 END)
            FROM AiQueryLog l
            GROUP BY l.modelName
            ORDER BY COUNT(l) DESC
            """)
    List<Object[]> aggregateByModel();

    @Query("""
            SELECT COUNT(l),
                   SUM(CASE WHEN l.status = 'SUCCESS' THEN 1 ELSE 0 END),
                   AVG(CASE WHEN l.status = 'SUCCESS' THEN l.latencyMs ELSE NULL END)
            FROM AiQueryLog l
            WHERE l.createdAt >= :since
            """)
    List<Object[]> summarizeSince(@Param("since") LocalDateTime since);

    @Modifying
    @Transactional
    @Query("DELETE FROM AiQueryLog l WHERE l.createdAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") LocalDateTime cutoff);
}
