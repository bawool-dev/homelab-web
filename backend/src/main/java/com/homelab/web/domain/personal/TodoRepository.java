package com.homelab.web.domain.personal;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface TodoRepository extends JpaRepository<Todo, Long> {

    @Query("""
            SELECT t FROM Todo t
            WHERE (:done IS NULL OR t.done = :done)
            ORDER BY t.done ASC,
                     CASE WHEN t.dueDate IS NULL THEN 1 ELSE 0 END ASC,
                     t.dueDate ASC,
                     CASE t.priority
                         WHEN com.homelab.web.domain.personal.TodoPriority.HIGH THEN 0
                         WHEN com.homelab.web.domain.personal.TodoPriority.MEDIUM THEN 1
                         ELSE 2
                     END ASC,
                     t.id DESC
            """)
    List<Todo> findFiltered(@Param("done") Boolean done);
}
