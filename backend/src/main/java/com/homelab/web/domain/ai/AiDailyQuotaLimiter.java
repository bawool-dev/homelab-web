package com.homelab.web.domain.ai;

import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import org.springframework.stereotype.Component;

import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;

/**
 * KST 자정 기준 인메모리 3단 AI 호출 제한기:
 * 1) 관리자 로그인 세션은 제한 완전 해제
 * 2) 전체 일일 상한 (기본 300회)
 * 3) 방문자 IP별 일일 상한 (기본 20회 — 시크릿 모드 우회 방지, IP는 디스크/DB에 저장하지 않음)
 */
@Component
public class AiDailyQuotaLimiter {

    static final int MAX_TRACKED_IPS = 2_000;
    private static final Pattern NUMERIC_IPV6_PATTERN = Pattern.compile("^[0-9a-fA-F:.]+$");

    private final AiProperties properties;
    private final Clock clock;

    private volatile LocalDate currentDate;
    private final AtomicInteger globalCount = new AtomicInteger(0);
    private final ConcurrentHashMap<String, AtomicInteger> perIpCounts = new ConcurrentHashMap<>();
    private final AtomicLong rateLimitedCount = new AtomicLong(0);
    private final AtomicLong busyCount = new AtomicLong(0);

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
        AtomicInteger ipCounter = perIpCounts.get(key);
        if (ipCounter == null) {
            if (perIpCounts.size() >= MAX_TRACKED_IPS) {
                perIpCounts.entrySet().removeIf(e -> e.getValue().get() <= 0);
            }
            if (perIpCounts.size() >= MAX_TRACKED_IPS) {
                throw new BusinessException(
                        ErrorCode.AI_RATE_LIMITED,
                        "현재 많은 요청이 몰려 AI 응답을 잠시 제한하고 있어요. 잠시 후 다시 시도해 주세요!"
                );
            }
            ipCounter = new AtomicInteger(0);
            perIpCounts.put(key, ipCounter);
        }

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
        String key = normalizeKey(clientIp);
        AtomicInteger ipCounter = perIpCounts.get(key);
        if (ipCounter != null) {
            int remaining = ipCounter.updateAndGet(v -> v > 0 ? v - 1 : 0);
            if (remaining == 0) {
                perIpCounts.remove(key);
            }
        }
    }

    public void recordRateLimited() {
        rateLimitedCount.incrementAndGet();
    }

    public void recordBusy() {
        busyCount.incrementAndGet();
    }

    /**
     * 방문자 IP를 집계 키로 정규화합니다.
     * - IPv6는 /64 프리픽스 단위로 정규화해 단일 /64 대역 내 호스트 비트 회전으로 IP 일일 한도를 우회하는 것을 방지합니다.
     * - DNS 역조회를 피하기 위해 숫자 IPv6 리터럴 형태일 때만 InetAddress 파싱을 수행합니다.
     */
    String normalizeKey(String clientIp) {
        if (clientIp == null || clientIp.isBlank()) {
            return "unknown";
        }
        String trimmed = clientIp.trim();
        String candidate = trimmed;
        if (candidate.startsWith("[") && candidate.endsWith("]") && candidate.length() > 2) {
            candidate = candidate.substring(1, candidate.length() - 1);
        }
        int zoneIdx = candidate.indexOf('%');
        if (zoneIdx > 0) {
            candidate = candidate.substring(0, zoneIdx);
        }
        if (candidate.indexOf(':') >= 0 && NUMERIC_IPV6_PATTERN.matcher(candidate).matches()) {
            try {
                InetAddress addr = InetAddress.getByName(candidate);
                if (addr instanceof Inet6Address) {
                    byte[] bytes = addr.getAddress();
                    return String.format(
                            Locale.ROOT,
                            "%02x%02x:%02x%02x:%02x%02x:%02x%02x::/64",
                            bytes[0], bytes[1], bytes[2], bytes[3],
                            bytes[4], bytes[5], bytes[6], bytes[7]
                    );
                }
                return addr.getHostAddress();
            } catch (UnknownHostException ignored) {
                return trimmed;
            }
        }
        return trimmed;
    }

    public synchronized QuotaSnapshot snapshot() {
        rolloverIfNeeded();
        return new QuotaSnapshot(
                globalCount.get(),
                properties.getDailyLimitGlobal(),
                properties.getDailyLimitPerIp(),
                perIpCounts.size(),
                rateLimitedCount.get(),
                busyCount.get()
        );
    }

    public synchronized void reset() {
        currentDate = LocalDate.now(clock);
        globalCount.set(0);
        perIpCounts.clear();
        rateLimitedCount.set(0);
        busyCount.set(0);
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
            int todayUniqueIps,
            long rateLimitedCount,
            long busyCount
    ) {
    }
}
