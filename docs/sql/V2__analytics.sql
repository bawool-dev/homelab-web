-- V2: 방문자 조회수(post/project) 및 로컬 AI 질의 통계/모델 비교 로그 (IP 비저장)

ALTER TABLE post
    ADD COLUMN view_count BIGINT NOT NULL DEFAULT 0;

ALTER TABLE project
    ADD COLUMN view_count BIGINT NOT NULL DEFAULT 0;

CREATE TABLE ai_query_log (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    buddy_id      VARCHAR(20)  NOT NULL,
    model_name    VARCHAR(120) NOT NULL,
    question      VARCHAR(500) NOT NULL,
    status        VARCHAR(30)  NOT NULL,
    latency_ms    INT          NOT NULL DEFAULT 0,
    admin_request BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at    DATETIME     NOT NULL,
    PRIMARY KEY (id),
    KEY idx_ai_query_log_created_at (created_at),
    KEY idx_ai_query_log_model_name (model_name),
    KEY idx_ai_query_log_buddy_id (buddy_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
