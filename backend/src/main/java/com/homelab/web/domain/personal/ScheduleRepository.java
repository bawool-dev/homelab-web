package com.homelab.web.domain.personal;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface ScheduleRepository extends JpaRepository<Schedule, Long> {

    @Query("""
            SELECT s FROM Schedule s
            WHERE (:rangeEndExclusive IS NULL OR s.startAt < :rangeEndExclusive)
              AND (:rangeStart IS NULL
                   OR s.endAt > :rangeStart
                   OR (s.endAt = :rangeStart AND s.startAt = :rangeStart))
            ORDER BY s.startAt ASC, s.id ASC
            """)
    List<Schedule> findOverlapping(
            @Param("rangeStart") LocalDateTime rangeStart,
            @Param("rangeEndExclusive") LocalDateTime rangeEndExclusive
    );
}
