-- ============================================================================
-- Flyway Migration: V3__personal_management.sql
-- M6 관리자 전용 개인 관리(다이어리 · 일정 · TODO) 스키마 (FR-031 ~ FR-036)
-- ============================================================================

CREATE TABLE diary (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    entry_date DATE         NOT NULL,
    title      VARCHAR(200) NOT NULL,
    content    MEDIUMTEXT   NOT NULL,
    mood       VARCHAR(30)  NULL,
    created_at DATETIME     NOT NULL,
    updated_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_diary_entry_date (entry_date),
    KEY idx_diary_entry_date (entry_date DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE schedule (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    title      VARCHAR(200) NOT NULL,
    start_at   DATETIME     NOT NULL,
    end_at     DATETIME     NOT NULL,
    all_day    BOOLEAN      NOT NULL DEFAULT FALSE,
    memo       TEXT         NULL,
    created_at DATETIME     NOT NULL,
    updated_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_schedule_range (start_at ASC, end_at ASC),
    CONSTRAINT chk_schedule_time CHECK (end_at >= start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE todo (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    title      VARCHAR(200) NOT NULL,
    due_date   DATE         NULL,
    priority   VARCHAR(16)  NOT NULL DEFAULT 'MEDIUM',
    done       BOOLEAN      NOT NULL DEFAULT FALSE,
    done_at    DATETIME     NULL,
    created_at DATETIME     NOT NULL,
    updated_at DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_todo_done_due (done ASC, due_date ASC, id DESC),
    CONSTRAINT chk_todo_priority CHECK (priority IN ('HIGH', 'MEDIUM', 'LOW'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
