package com.homelab.web.domain.home;

import com.homelab.web.domain.ai.AiProperties;
import com.homelab.web.domain.ai.AiQueryLogRepository;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.profile.Profile;
import com.homelab.web.domain.profile.ProfileService;
import com.homelab.web.domain.project.ProjectRepository;
import com.homelab.web.global.response.ApiResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.lang.management.ManagementFactory;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.List;

@RestController
@RequestMapping("/api/v1/home")
public class HomeEndpoint {

    private static final PageRequest TOP_3_PROJECTS = PageRequest.of(0, 3);
    private static final PageRequest TOP_5_POSTS = PageRequest.of(0, 5);

    private final ProfileService profileService;
    private final ProjectRepository projectRepository;
    private final PostRepository postRepository;
    private final AiProperties aiProperties;
    private final AiQueryLogRepository aiQueryLogRepository;
    private final Clock clock;
    private final Path lastBackupMarkerPath;

    public HomeEndpoint(
            ProfileService profileService,
            ProjectRepository projectRepository,
            PostRepository postRepository,
            AiProperties aiProperties,
            AiQueryLogRepository aiQueryLogRepository,
            Clock clock,
            @Value("${app.log-dir:${LOG_DIR:./logs}}") String logDir
    ) {
        this.profileService = profileService;
        this.projectRepository = projectRepository;
        this.postRepository = postRepository;
        this.aiProperties = aiProperties;
        this.aiQueryLogRepository = aiQueryLogRepository;
        this.clock = clock;
        this.lastBackupMarkerPath = Path.of(logDir, "last-backup.txt");
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<HomeResponse> fetchHomeSummary() {
        Profile profile = profileService.getEntity();

        List<HomeResponse.FeaturedProjectCard> featured = projectRepository
                .findByVisibleTrueAndFeaturedTrueOrderBySortOrderAscIdDesc(TOP_3_PROJECTS)
                .stream()
                .map(HomeResponse.FeaturedProjectCard::from)
                .toList();

        List<HomeResponse.LatestPostItem> latest = postRepository
                .findByStatusOrderByPublishedAtDescIdDesc(PostStatus.PUBLISHED, TOP_5_POSTS)
                .stream()
                .map(HomeResponse.LatestPostItem::from)
                .toList();

        return ApiResponse.of(new HomeResponse(
                HomeResponse.HomeProfileSummary.from(profile),
                featured,
                latest,
                buildServerStatus()
        ));
    }

    private HomeResponse.ServerStatus buildServerStatus() {
        var runtimeBean = ManagementFactory.getRuntimeMXBean();
        long uptimeSeconds = Math.max(0L, runtimeBean.getUptime() / 1000L);
        LocalDateTime deployedAt = Instant.ofEpochMilli(runtimeBean.getStartTime())
                .atZone(clock.getZone())
                .toLocalDateTime()
                .truncatedTo(ChronoUnit.SECONDS);
        LocalDateTime lastBackupAt = readLastBackupTimestamp();
        boolean aiEnabled = aiProperties.isEnabled();
        LocalDateTime since24h = LocalDateTime.now(clock).minusHours(24);
        long aiSuccessCount24h = 0L;
        Long aiAvgLatencyMs24h = null;
        List<Object[]> recentRows = aiQueryLogRepository.summarizeSince(since24h);
        if (!recentRows.isEmpty()) {
            Object[] row = recentRows.getFirst();
            aiSuccessCount24h = row[1] != null ? ((Number) row[1]).longValue() : 0L;
            if (aiSuccessCount24h > 0 && row[2] != null) {
                aiAvgLatencyMs24h = Math.round(((Number) row[2]).doubleValue());
            }
        }
        return new HomeResponse.ServerStatus(
                uptimeSeconds,
                deployedAt,
                lastBackupAt,
                aiEnabled,
                aiEnabled ? "LIVE" : "STANDBY",
                aiAvgLatencyMs24h,
                aiSuccessCount24h
        );
    }

    private LocalDateTime readLastBackupTimestamp() {
        try {
            if (!Files.isRegularFile(lastBackupMarkerPath)) {
                return null;
            }
            String raw = Files.readString(lastBackupMarkerPath, StandardCharsets.UTF_8).trim();
            if (raw.isEmpty()) {
                return null;
            }
            return LocalDateTime.parse(raw).truncatedTo(ChronoUnit.SECONDS);
        } catch (DateTimeParseException | java.io.IOException ignored) {
            return null;
        }
    }
}
