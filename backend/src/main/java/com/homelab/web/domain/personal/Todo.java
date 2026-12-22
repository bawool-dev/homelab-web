package com.homelab.web.domain.personal;

import com.homelab.web.global.entity.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "todo")
public class Todo extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false, length = 16)
    private TodoPriority priority;

    @Column(name = "done", nullable = false)
    private boolean done;

    @Column(name = "done_at")
    private LocalDateTime doneAt;

    protected Todo() {
    }

    public Todo(String title, LocalDate dueDate, TodoPriority priority) {
        this.title = title;
        this.dueDate = dueDate;
        this.priority = priority != null ? priority : TodoPriority.MEDIUM;
        this.done = false;
        this.doneAt = null;
    }

    public void update(String title, LocalDate dueDate, TodoPriority priority, boolean done, LocalDateTime now) {
        this.title = title;
        this.dueDate = dueDate;
        this.priority = priority != null ? priority : TodoPriority.MEDIUM;
        applyDoneState(done, now);
    }

    public void toggleDone(LocalDateTime now) {
        applyDoneState(!this.done, now);
    }

    public void setDone(boolean done, LocalDateTime now) {
        applyDoneState(done, now);
    }

    private void applyDoneState(boolean nextDone, LocalDateTime now) {
        if (nextDone && !this.done) {
            this.done = true;
            this.doneAt = now;
        } else if (!nextDone && this.done) {
            this.done = false;
            this.doneAt = null;
        }
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public TodoPriority getPriority() {
        return priority;
    }

    public boolean isDone() {
        return done;
    }

    public LocalDateTime getDoneAt() {
        return doneAt;
    }
}
