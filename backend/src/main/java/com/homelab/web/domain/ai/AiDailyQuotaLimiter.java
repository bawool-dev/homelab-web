package com.homelab.web.domain.ai;

import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * KST 자정 기준 인메모리 3단 AI 호출 제한기:
 * 1) 관리자 로그인 세션은 제한 완전 해제
 * 2) 전체 일일 상한 (기본 300회)
 * 3) 방문자 IP별 일일 상한 (기본 20회 — 시크릿 모드 우회 방지, IP는 디스크/DB에 저장하지 않음)
 */
@Component
public class AiDailyQuotaLimiter {

    private final AiProperties properties;
    private final Clock clock;

    private volatile LocalDate currentDate;
    private final AtomicInteger globalCount = new AtomicInteger(0);
    private final ConcurrentHashMap<String, AtomicInteger> perIpCounts = new ConcurrentHashMap<>();

    public AiDailyQuotaLimiter(AiProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
        this.currentDate = LocalDate.now(clock);
    }

    public synchronized LocalDate checkAndConsume(String clientIp, boolean isAdmin) {
        rolloverIfNeeded();
        if (isAdmin) {
            return currentDate;
        }

        int globalLimit = properties.getDailyLimitGlobal();
        if (globalCount.get() >= globalLimit) {
            throw new BusinessException(
                    ErrorCode.AI_RATE_LIMITED,
                    "오늘 BW.lab AI 버디의 전체 질문 한도(" + globalLimit + "회)가 모두 소진되었어요. 내일 다시 놀러 와 주세요!"
            );
        }

        String key = normalizeKey(clientIp);
        AtomicInteger ipCounter = perIpCounts.computeIfAbsent(key, k -> new AtomicInteger(0));
        int ipLimit = properties.getDailyLimitPerIp();
        if (ipCounter.get() >= ipLimit) {
            throw new BusinessException(
                    ErrorCode.AI_RATE_LIMITED,
                    "오늘 질문 가능한 한도(" + ipLimit + "회)에 도달했어요. 내일 다시 물어보시거나 IT Lab 문서를 둘러봐 주세요!"
            );
        }

        globalCount.incrementAndGet();
        ipCounter.incrementAndGet();
        return currentDate;
    }

    /**
     * 첫 토큰/응답 전달 전 업스트림 LLM 장애(연결 실패·5xx 등)로 실패한 경우에만 당일 한도를 1회 복구합니다.
     * 자정 롤오버 이후 이전 날짜 요청은 무시해 음수나 다음 날 카운터 차감을 방지합니다.
     */
    public synchronized void refund(String clientIp, boolean isAdmin, LocalDate consumedDate) {
        if (isAdmin || consumedDate == null) {
            return;
        }
        rolloverIfNeeded();
        if (!consumedDate.equals(currentDate)) {
            return;
        }
        globalCount.updateAndGet(v -> v > 0 ? v - 1 : 0);
        AtomicInteger ipCounter = perIpCounts.get(normalizeKey(clientIp));
        if (ipCounter != null) {
            ipCounter.updateAndGet(v -> v > 0 ? v - 1 : 0);
        }
    }

    private String normalizeKey(String clientIp) {
        return (clientIp == null || clientIp.isBlank()) ? "unknown" : clientIp.trim();
    }

    public synchronized QuotaSnapshot snapshot() {
        rolloverIfNeeded();
        return new QuotaSnapshot(
                globalCount.get(),
                properties.getDailyLimitGlobal(),
                properties.getDailyLimitPerIp(),
                perIpCounts.size()
        );
    }

    public synchronized void reset() {
        currentDate = LocalDate.now(clock);
        globalCount.set(0);
        perIpCounts.clear();
    }

    private void rolloverIfNeeded() {
        LocalDate today = LocalDate.now(clock);
        if (!today.equals(currentDate)) {
            currentDate = today;
            globalCount.set(0);
            perIpCounts.clear();
        }
    }

    public record QuotaSnapshot(
            int todayVisitorCalls,
            int dailyLimitGlobal,
            int dailyLimitPerIp,
            int todayUniqueIps
    ) {
    }
}
