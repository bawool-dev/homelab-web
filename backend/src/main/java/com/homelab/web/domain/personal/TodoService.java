package com.homelab.web.domain.personal;

import com.homelab.web.domain.personal.dto.TodoRequest;
import com.homelab.web.domain.personal.dto.TodoResponse;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class TodoService {

    private final TodoRepository todoRepository;
    private final Clock clock;

    public TodoService(TodoRepository todoRepository, Clock clock) {
        this.todoRepository = todoRepository;
        this.clock = clock;
    }

    public List<TodoResponse> list(Boolean done) {
        return todoRepository.findFiltered(done).stream()
                .map(TodoResponse::from)
                .toList();
    }

    @Transactional
    public TodoResponse create(TodoRequest request) {
        Todo todo = new Todo(
                request.title().trim(),
                request.dueDate(),
                request.priority() != null ? request.priority() : TodoPriority.MEDIUM
        );
        if (Boolean.TRUE.equals(request.done())) {
            todo.toggleDone(nowSeconds());
        }
        return TodoResponse.from(todoRepository.save(todo));
    }

    @Transactional
    public TodoResponse update(Long id, TodoRequest request) {
        Todo todo = todoRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "할 일을 찾을 수 없습니다."));
        boolean targetDone = request.done() != null ? request.done() : todo.isDone();
        todo.update(
                request.title().trim(),
                request.dueDate(),
                request.priority() != null ? request.priority() : todo.getPriority(),
                targetDone,
                nowSeconds()
        );
        todoRepository.flush();
        return TodoResponse.from(todo);
    }

    @Transactional
    public TodoResponse toggle(Long id, Boolean desiredDone) {
        Todo todo = todoRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "할 일을 찾을 수 없습니다."));
        if (desiredDone != null) {
            todo.setDone(desiredDone, nowSeconds());
        } else {
            todo.toggleDone(nowSeconds());
        }
        todoRepository.flush();
        return TodoResponse.from(todo);
    }

    @Transactional
    public void delete(Long id) {
        Todo todo = todoRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "할 일을 찾을 수 없습니다."));
        todoRepository.delete(todo);
    }

    private LocalDateTime nowSeconds() {
        return LocalDateTime.now(clock).truncatedTo(ChronoUnit.SECONDS);
    }
}
