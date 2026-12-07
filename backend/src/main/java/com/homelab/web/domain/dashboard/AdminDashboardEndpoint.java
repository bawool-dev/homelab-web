package com.homelab.web.domain.dashboard;

import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.project.ProjectRepository;
import com.homelab.web.global.response.ApiResponse;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
public class AdminDashboardEndpoint {

    private final PostRepository postRepository;
    private final ProjectRepository projectRepository;

    public AdminDashboardEndpoint(PostRepository postRepository, ProjectRepository projectRepository) {
        this.postRepository = postRepository;
        this.projectRepository = projectRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<DashboardResponse> fetchDashboard() {
        DashboardResponse.Counts counts = new DashboardResponse.Counts(
                postRepository.countByStatus(PostStatus.PUBLISHED),
                postRepository.countByStatus(PostStatus.DRAFT),
                projectRepository.count(),
                projectRepository.countByVisibleTrue()
        );

        Stream<DashboardResponse.RecentUpdateItem> postItems = postRepository
                .findTop5ByOrderByUpdatedAtDescIdDesc()
                .stream()
                .map(p -> new DashboardResponse.RecentUpdateItem(
                        "POST",
                        p.getId(),
                        p.getTitle(),
                        p.getStatus().name(),
                        p.getUpdatedAt()
                ));

        Stream<DashboardResponse.RecentUpdateItem> projectItems = projectRepository
                .findTop5ByOrderByUpdatedAtDescIdDesc()
                .stream()
                .map(pr -> new DashboardResponse.RecentUpdateItem(
                        "PROJECT",
                        pr.getId(),
                        pr.getTitle(),
                        pr.isVisible() ? "VISIBLE" : "HIDDEN",
                        pr.getUpdatedAt()
                ));

        List<DashboardResponse.RecentUpdateItem> mergedTop5 = Stream.concat(postItems, projectItems)
                .sorted(Comparator.comparing(DashboardResponse.RecentUpdateItem::updatedAt).reversed())
                .limit(5)
                .toList();

        return ApiResponse.of(new DashboardResponse(counts, mergedTop5));
    }
}
