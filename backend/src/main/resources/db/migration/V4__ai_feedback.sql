-- M7 AI 답변 기록, 참고 문서, 방문자 피드백(👍/👎) 컬럼 추가
ALTER TABLE ai_query_log ADD COLUMN answer TEXT NULL;
ALTER TABLE ai_query_log ADD COLUMN referenced_slugs VARCHAR(300) NULL;
ALTER TABLE ai_query_log ADD COLUMN feedback VARCHAR(10) NULL;
ALTER TABLE ai_query_log ADD COLUMN feedback_token VARCHAR(36) NULL;

CREATE INDEX idx_ai_query_log_feedback ON ai_query_log (feedback);
