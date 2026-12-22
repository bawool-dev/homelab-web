package com.homelab.web.domain.ai;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "ai_query_log")
public class AiQueryLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "buddy_id", nullable = false, length = 20)
    private String buddyId;

    @Column(name = "model_name", nullable = false, length = 120)
    private String modelName;

    @Column(name = "question", nullable = false, length = 500)
    private String question;

    @Column(name = "answer", columnDefinition = "TEXT")
    private String answer;

    @Column(name = "referenced_slugs", length = 300)
    private String referencedSlugs;

    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "feedback", length = 10)
    private String feedback;

    @Column(name = "feedback_token", length = 36)
    private String feedbackToken;

    @Column(name = "latency_ms", nullable = false)
    private int latencyMs;

    @Column(name = "admin_request", nullable = false)
    private boolean adminRequest;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected AiQueryLog() {
    }

    public AiQueryLog(
            String buddyId,
            String modelName,
            String question,
            String status,
            int latencyMs,
            boolean adminRequest,
            LocalDateTime createdAt
    ) {
        this(buddyId, modelName, question, null, null, status, null, latencyMs, adminRequest, createdAt);
    }

    public AiQueryLog(
            String buddyId,
            String modelName,
            String question,
            String answer,
            String referencedSlugs,
            String status,
            String feedbackToken,
            int latencyMs,
            boolean adminRequest,
            LocalDateTime createdAt
    ) {
        this.buddyId = buddyId;
        this.modelName = modelName;
        this.question = question;
        this.answer = answer;
        this.referencedSlugs = referencedSlugs;
        this.status = status;
        this.feedbackToken = feedbackToken;
        this.latencyMs = Math.max(0, latencyMs);
        this.adminRequest = adminRequest;
        this.createdAt = createdAt;
    }

    public void applyFeedback(String feedback) {
        this.feedback = feedback;
    }

    public Long getId() {
        return id;
    }

    public String getBuddyId() {
        return buddyId;
    }

    public String getModelName() {
        return modelName;
    }

    public String getQuestion() {
        return question;
    }

    public String getAnswer() {
        return answer;
    }

    public String getReferencedSlugs() {
        return referencedSlugs;
    }

    public String getStatus() {
        return status;
    }

    public String getFeedback() {
        return feedback;
    }

    public String getFeedbackToken() {
        return feedbackToken;
    }

    public int getLatencyMs() {
        return latencyMs;
    }

    public boolean isAdminRequest() {
        return adminRequest;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
