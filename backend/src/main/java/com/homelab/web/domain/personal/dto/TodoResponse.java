package com.homelab.web.domain.personal.dto;

import com.homelab.web.domain.personal.Todo;
import com.homelab.web.domain.personal.TodoPriority;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record TodoResponse(
        Long id,
        String title,
        LocalDate dueDate,
        TodoPriority priority,
        boolean done,
        LocalDateTime doneAt,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static TodoResponse from(Todo todo) {
        return new TodoResponse(
                todo.getId(),
                todo.getTitle(),
                todo.getDueDate(),
                todo.getPriority(),
                todo.isDone(),
                todo.getDoneAt(),
                todo.getCreatedAt(),
                todo.getUpdatedAt()
        );
    }
}
