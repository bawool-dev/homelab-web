package com.homelab.web.domain.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface AiQueryLogRepository extends JpaRepository<AiQueryLog, Long> {

    List<AiQueryLog> findTop15ByOrderByIdDesc();

    long countByCreatedAtGreaterThanEqual(LocalDateTime startOfDay);

    long countByStatus(String status);

    @Query("SELECT l.buddyId, COUNT(l) FROM AiQueryLog l GROUP BY l.buddyId")
    List<Object[]> countGroupedByBuddy();

    @Query("""
            SELECT l.modelName,
                   COUNT(l),
                   SUM(CASE WHEN l.status = 'SUCCESS' THEN 1 ELSE 0 END),
                   SUM(CASE WHEN l.status <> 'SUCCESS' THEN 1 ELSE 0 END),
                   COALESCE(AVG(CASE WHEN l.status = 'SUCCESS' THEN l.latencyMs ELSE NULL END), 0)
            FROM AiQueryLog l
            GROUP BY l.modelName
            ORDER BY COUNT(l) DESC
            """)
    List<Object[]> aggregateByModel();
}
