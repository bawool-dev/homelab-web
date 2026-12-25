package com.homelab.web.global.web;

import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 동일 IP의 짧은 새로고침(F5 연타)으로 조회수가 과도하게 증가하는 것을 방지하는 경량 인메모리 중복 방지기 (10분 TTL).
 */
@Component
public class ViewDeduplicator {

    private static final long TTL_MILLIS = Duration.ofMinutes(10).toMillis();
    private static final int MAX_ENTRIES = 5_000;

    private final Clock clock;
    private final ConcurrentHashMap<String, Long> seenAt = new ConcurrentHashMap<>();

    public ViewDeduplicator(Clock clock) {
        this.clock = clock;
    }

    public boolean shouldCount(String contentKey, String clientIp) {
        long now = clock.millis();
        if (seenAt.size() >= MAX_ENTRIES) {
            seenAt.entrySet().removeIf(entry -> now - entry.getValue() >= TTL_MILLIS);
            // TTL 이내 대량 고유 키 유입 시 O(N) 반복 순회 및 메모리 무한 증가 방지
            if (seenAt.size() >= MAX_ENTRIES) {
                seenAt.clear();
            }
        }

        String compositeKey = contentKey + "|" + (clientIp == null ? "unknown" : clientIp);
        boolean[] counted = {false};
        seenAt.compute(compositeKey, (key, previous) -> {
            if (previous != null && now - previous < TTL_MILLIS) {
                return previous;
            }
            counted[0] = true;
            return now;
        });
        return counted[0];
    }
}
