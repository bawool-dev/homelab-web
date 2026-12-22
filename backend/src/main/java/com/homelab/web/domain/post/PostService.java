package com.homelab.web.domain.post;

import com.homelab.web.domain.category.Category;
import com.homelab.web.domain.category.CategoryService;
import com.homelab.web.domain.media.Media;
import com.homelab.web.domain.media.MediaService;
import com.homelab.web.domain.post.dto.PostDetailResponse;
import com.homelab.web.domain.post.dto.PostSaveRequest;
import com.homelab.web.domain.post.dto.PostSummaryResponse;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import com.homelab.web.global.error.ErrorResponse;
import com.homelab.web.global.response.PageResponse;
import com.homelab.web.global.validation.ValidationPatterns;
import com.homelab.web.global.web.ViewDeduplicator;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class PostService {

    private static final PageRequest SINGLE_ITEM = PageRequest.of(0, 1);

    private final PostRepository postRepository;
    private final CategoryService categoryService;
    private final MediaService mediaService;
    private final ViewDeduplicator viewDeduplicator;
    private final Clock clock;

    public PostService(
            PostRepository postRepository,
            CategoryService categoryService,
            MediaService mediaService,
            ViewDeduplicator viewDeduplicator,
            Clock clock
    ) {
        this.postRepository = postRepository;
        this.categoryService = categoryService;
        this.mediaService = mediaService;
        this.viewDeduplicator = viewDeduplicator;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<PostSummaryResponse> listPublic(String categorySlug, String keyword, int page, int size) {
        PageRequest pageable = toPageRequest(page, size, 50);
        Page<Post> found = postRepository.findPublicPosts(
                ValidationPatterns.blankToNull(categorySlug),
                ValidationPatterns.blankToNull(keyword),
                pageable
        );
        return PageResponse.from(found.map(PostSummaryResponse::from));
    }

    @Transactional
    public PostDetailResponse getPublicBySlug(String slug, String clientIp) {
        Post target = postRepository.findBySlugAndStatus(slug, PostStatus.PUBLISHED)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "게시글을 찾을 수 없습니다."));
        if (viewDeduplicator.shouldCount("post:" + target.getId(), clientIp)) {
            postRepository.incrementViewCount(target.getId());
        }
        Post older = firstOrNull(postRepository.findPreviousPublished(target.getPublishedAt(), target.getId(), SINGLE_ITEM));
        Post newer = firstOrNull(postRepository.findNextPublished(target.getPublishedAt(), target.getId(), SINGLE_ITEM));
        return PostDetailResponse.from(target, older, newer);
    }

    @Transactional(readOnly = true)
    public PageResponse<PostSummaryResponse> listAdmin(PostStatus status, Long categoryId, String keyword, int page, int size) {
        PageRequest pageable = toPageRequest(page, size, 100);
        Page<Post> found = postRepository.findAdminPosts(
                status,
                categoryId,
                ValidationPatterns.blankToNull(keyword),
                pageable
        );
        return PageResponse.from(found.map(PostSummaryResponse::from));
    }

    @Transactional(readOnly = true)
    public PostDetailResponse getAdminById(Long id) {
        Post target = postRepository.findWithDetailsById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "게시글을 찾을 수 없습니다."));
        return PostDetailResponse.from(target, null, null);
    }

    @Transactional
    public PostDetailResponse create(PostSaveRequest req) {
        String normalizedSlug = req.slug().trim();
        ensureUniqueSlug(normalizedSlug, null);

        Category category = categoryService.getEntity(req.categoryId());
        Media thumbnail = mediaService.findOptionalEntity(req.thumbnailId());
        LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.SECONDS);

        Post saved = postRepository.save(new Post(
                category,
                thumbnail,
                req.title().trim(),
                normalizedSlug,
                req.summary(),
                req.content(),
                req.status(),
                now
        ));
        return PostDetailResponse.from(saved, null, null);
    }

    @Transactional
    public PostDetailResponse update(Long id, PostSaveRequest req) {
        Post target = postRepository.findWithDetailsById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "게시글을 찾을 수 없습니다."));
        String normalizedSlug = req.slug().trim();
        ensureUniqueSlug(normalizedSlug, id);

        Category category = categoryService.getEntity(req.categoryId());
        Media thumbnail = mediaService.findOptionalEntity(req.thumbnailId());
        LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.SECONDS);

        target.update(
                category,
                thumbnail,
                req.title().trim(),
                normalizedSlug,
                req.summary(),
                req.content(),
                req.status(),
                now
        );
        return PostDetailResponse.from(postRepository.save(target), null, null);
    }

    @Transactional
    public void delete(Long id) {
        Post target = postRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "게시글을 찾을 수 없습니다."));
        postRepository.delete(target);
    }

    private void ensureUniqueSlug(String slug, Long excludeId) {
        boolean duplicated = excludeId == null
                ? postRepository.existsBySlug(slug)
                : postRepository.existsBySlugAndIdNot(slug, excludeId);
        if (duplicated) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_RESOURCE,
                    "이미 사용 중인 게시글 slug입니다.",
                    List.of(new ErrorResponse.FieldError("slug", "이미 존재하는 slug입니다."))
            );
        }
    }

    private PageRequest toPageRequest(int page, int size, int maxSize) {
        int clampedPage = Math.max(page, 1);
        int clampedSize = Math.min(Math.max(size, 1), maxSize);
        return PageRequest.of(clampedPage - 1, clampedSize);
    }

    private Post firstOrNull(List<Post> items) {
        return items.isEmpty() ? null : items.getFirst();
    }
}
