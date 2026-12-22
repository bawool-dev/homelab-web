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

    @Column(name = "status", nullable = false, length = 30)
    private String status;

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
        this.buddyId = buddyId;
        this.modelName = modelName;
        this.question = question;
        this.status = status;
        this.latencyMs = Math.max(0, latencyMs);
        this.adminRequest = adminRequest;
        this.createdAt = createdAt;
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

    public String getStatus() {
        return status;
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
