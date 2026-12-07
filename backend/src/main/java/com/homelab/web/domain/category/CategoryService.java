package com.homelab.web.domain.category;

import com.homelab.web.domain.category.dto.CategoryRequest;
import com.homelab.web.domain.category.dto.CategoryResponse;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.post.PostStatus;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import com.homelab.web.global.error.ErrorResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final PostRepository postRepository;

    public CategoryService(CategoryRepository categoryRepository, PostRepository postRepository) {
        this.categoryRepository = categoryRepository;
        this.postRepository = postRepository;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getPublicCategories() {
        Map<Long, Long> counts = toCountMap(postRepository.countGroupedByCategoryIdAndStatus(PostStatus.PUBLISHED));
        return categoryRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(c -> CategoryResponse.from(c, counts.getOrDefault(c.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getAdminCategories() {
        Map<Long, Long> counts = toCountMap(postRepository.countGroupedByCategoryId());
        return categoryRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(c -> CategoryResponse.from(c, counts.getOrDefault(c.getId(), 0L)))
                .toList();
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        String name = request.name().trim();
        String slug = request.slug().trim();

        validateUniqueness(name, slug, null);

        Category saved = categoryRepository.save(new Category(name, slug, request.resolvedSortOrder()));
        return CategoryResponse.from(saved, 0L);
    }

    @Transactional
    public CategoryResponse update(Long id, CategoryRequest request) {
        Category category = getEntity(id);
        String name = request.name().trim();
        String slug = request.slug().trim();

        validateUniqueness(name, slug, id);

        category.update(name, slug, request.resolvedSortOrder());
        long count = toCountMap(postRepository.countGroupedByCategoryId()).getOrDefault(id, 0L);
        return CategoryResponse.from(categoryRepository.save(category), count);
    }

    @Transactional
    public void delete(Long id) {
        Category category = getEntity(id);
        if (postRepository.existsByCategoryId(id)) {
            throw new BusinessException(
                    ErrorCode.CATEGORY_IN_USE,
                    "게시글이 연결된 카테고리는 삭제할 수 없습니다."
            );
        }
        categoryRepository.delete(category);
    }

    @Transactional(readOnly = true)
    public Category getEntity(Long id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "카테고리를 찾을 수 없습니다."));
    }

    private void validateUniqueness(String name, String slug, Long excludeId) {
        boolean nameDup = excludeId == null
                ? categoryRepository.existsByName(name)
                : categoryRepository.existsByNameAndIdNot(name, excludeId);
        if (nameDup) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_RESOURCE,
                    "이미 사용 중인 카테고리 이름입니다.",
                    List.of(new ErrorResponse.FieldError("name", "이미 존재하는 카테고리 이름입니다."))
            );
        }

        boolean slugDup = excludeId == null
                ? categoryRepository.existsBySlug(slug)
                : categoryRepository.existsBySlugAndIdNot(slug, excludeId);
        if (slugDup) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_RESOURCE,
                    "이미 사용 중인 카테고리 slug입니다.",
                    List.of(new ErrorResponse.FieldError("slug", "이미 존재하는 slug입니다."))
            );
        }
    }

    private Map<Long, Long> toCountMap(List<Object[]> rows) {
        Map<Long, Long> map = new HashMap<>();
        for (Object[] row : rows) {
            map.put((Long) row[0], (Long) row[1]);
        }
        return map;
    }
}
