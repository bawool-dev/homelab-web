package com.homelab.web.domain.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.ai")
public class AiProperties {

    private boolean enabled = false;
    private String baseUrl = "http://localhost:10100/inference/v1";
    private String model = "qwen3-30b-a3b";
    private String apiKey = "";
    private int timeoutSeconds = 120;
    private int maxTokens = 512;
    private int maxConcurrent = 2;
    private double temperature = 0.35;
    private String reasoningEffort = "";
    private int dailyLimitPerIp = 20;
    private int dailyLimitGlobal = 300;

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public String getBaseUrl() {
        return baseUrl;
    }

    public void setBaseUrl(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    public String getModel() {
        return model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public String getApiKey() {
        return apiKey;
    }

    public void setApiKey(String apiKey) {
        this.apiKey = apiKey;
    }

    public int getTimeoutSeconds() {
        return timeoutSeconds;
    }

    public void setTimeoutSeconds(int timeoutSeconds) {
        this.timeoutSeconds = Math.max(5, timeoutSeconds);
    }

    public int getMaxTokens() {
        return maxTokens;
    }

    public void setMaxTokens(int maxTokens) {
        this.maxTokens = Math.max(64, Math.min(2048, maxTokens));
    }

    public int getMaxConcurrent() {
        return maxConcurrent;
    }

    public void setMaxConcurrent(int maxConcurrent) {
        this.maxConcurrent = Math.max(1, Math.min(16, maxConcurrent));
    }

    public double getTemperature() {
        return temperature;
    }

    public void setTemperature(double temperature) {
        this.temperature = Math.max(0.0, Math.min(1.5, temperature));
    }

    public String getReasoningEffort() {
        return reasoningEffort;
    }

    public void setReasoningEffort(String reasoningEffort) {
        this.reasoningEffort = reasoningEffort != null ? reasoningEffort : "";
    }

    public int getDailyLimitPerIp() {
        return dailyLimitPerIp;
    }

    public void setDailyLimitPerIp(int dailyLimitPerIp) {
        this.dailyLimitPerIp = Math.max(1, dailyLimitPerIp);
    }

    public int getDailyLimitGlobal() {
        return dailyLimitGlobal;
    }

    public void setDailyLimitGlobal(int dailyLimitGlobal) {
        this.dailyLimitGlobal = Math.max(1, dailyLimitGlobal);
    }
}
