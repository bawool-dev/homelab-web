package com.homelab.web.domain.home;

import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.domain.profile.Profile;
import com.homelab.web.domain.profile.ProfileService;
import com.homelab.web.domain.project.ProjectRepository;
import com.homelab.web.global.response.ApiResponse;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/home")
public class HomeEndpoint {

    private static final PageRequest TOP_3_PROJECTS = PageRequest.of(0, 3);
    private static final PageRequest TOP_5_POSTS = PageRequest.of(0, 5);

    private final ProfileService profileService;
    private final ProjectRepository projectRepository;
    private final PostRepository postRepository;

    public HomeEndpoint(
            ProfileService profileService,
            ProjectRepository projectRepository,
            PostRepository postRepository
    ) {
        this.profileService = profileService;
        this.projectRepository = projectRepository;
        this.postRepository = postRepository;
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
                latest
        ));
    }
}
