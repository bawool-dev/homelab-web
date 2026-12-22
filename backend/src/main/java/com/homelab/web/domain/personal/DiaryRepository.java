package com.homelab.web.domain.personal;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface DiaryRepository extends JpaRepository<Diary, Long> {

    boolean existsByEntryDate(LocalDate entryDate);

    boolean existsByEntryDateAndIdNot(LocalDate entryDate, Long id);

    @Query("""
            SELECT d FROM Diary d
            WHERE (:fromDate IS NULL OR d.entryDate >= :fromDate)
              AND (:toDate IS NULL OR d.entryDate <= :toDate)
              AND (:keyword IS NULL
                   OR LOWER(d.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(d.content) LIKE LOWER(CONCAT('%', :keyword, '%')))
            ORDER BY d.entryDate DESC, d.id DESC
            """)
    List<Diary> search(
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            @Param("keyword") String keyword
    );
}
