package com.homelab.web.domain.project;

import com.homelab.web.domain.media.Media;
import com.homelab.web.domain.media.MediaService;
import com.homelab.web.domain.project.dto.ProjectDetailResponse;
import com.homelab.web.domain.project.dto.ProjectSaveRequest;
import com.homelab.web.domain.project.dto.ProjectSummaryResponse;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import com.homelab.web.global.error.ErrorResponse;
import com.homelab.web.global.response.PageResponse;
import com.homelab.web.global.web.ViewDeduplicator;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final MediaService mediaService;
    private final ViewDeduplicator viewDeduplicator;

    public ProjectService(
            ProjectRepository projectRepository,
            MediaService mediaService,
            ViewDeduplicator viewDeduplicator
    ) {
        this.projectRepository = projectRepository;
        this.mediaService = mediaService;
        this.viewDeduplicator = viewDeduplicator;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProjectSummaryResponse> listPublic(String rawType, int page, int size) {
        ProjectType parsedType = parseOptionalType(rawType);
        Page<Project> found = projectRepository.findPublicProjects(parsedType, toPageRequest(page, size, 50));
        return PageResponse.from(found.map(ProjectSummaryResponse::from));
    }

    @Transactional
    public ProjectDetailResponse getPublicBySlug(String slug, String clientIp) {
        Project item = projectRepository.findBySlugAndVisibleTrue(slug)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "프로젝트를 찾을 수 없습니다."));
        if (viewDeduplicator.shouldCount("project:" + item.getId(), clientIp)) {
            projectRepository.incrementViewCount(item.getId());
        }
        return ProjectDetailResponse.from(item);
    }

    @Transactional(readOnly = true)
    public PageResponse<ProjectSummaryResponse> listAdmin(String rawType, int page, int size) {
        ProjectType parsedType = parseOptionalType(rawType);
        Page<Project> found = projectRepository.findAdminProjects(parsedType, toPageRequest(page, size, 100));
        return PageResponse.from(found.map(ProjectSummaryResponse::from));
    }

    @Transactional(readOnly = true)
    public ProjectDetailResponse getAdminById(Long id) {
        Project item = projectRepository.findWithDetailsById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "프로젝트를 찾을 수 없습니다."));
        return ProjectDetailResponse.from(item);
    }

    @Transactional
    public ProjectDetailResponse create(ProjectSaveRequest req) {
        String slug = req.slug().trim();
        ensureUniqueSlug(slug, null);
        validateDateRange(req.startDate(), req.endDate());
        Media thumbnail = mediaService.findOptionalEntity(req.thumbnailId());

        Project saved = projectRepository.save(new Project(
                thumbnail,
                req.title().trim(),
                slug,
                req.type(),
                req.summary().trim(),
                req.content(),
                req.techStack(),
                req.role(),
                req.startDate(),
                req.endDate(),
                req.githubUrl(),
                req.demoUrl(),
                req.resolvedFeatured(),
                req.resolvedVisible(),
                req.resolvedSortOrder()
        ));
        return ProjectDetailResponse.from(saved);
    }

    @Transactional
    public ProjectDetailResponse update(Long id, ProjectSaveRequest req) {
        Project item = projectRepository.findWithDetailsById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "프로젝트를 찾을 수 없습니다."));
        String slug = req.slug().trim();
        ensureUniqueSlug(slug, id);
        validateDateRange(req.startDate(), req.endDate());
        Media thumbnail = mediaService.findOptionalEntity(req.thumbnailId());

        item.update(
                thumbnail,
                req.title().trim(),
                slug,
                req.type(),
                req.summary().trim(),
                req.content(),
                req.techStack(),
                req.role(),
                req.startDate(),
                req.endDate(),
                req.githubUrl(),
                req.demoUrl(),
                req.resolvedFeatured(),
                req.resolvedVisible(),
                req.resolvedSortOrder()
        );
        return ProjectDetailResponse.from(projectRepository.save(item));
    }

    @Transactional
    public void delete(Long id) {
        Project item = projectRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "프로젝트를 찾을 수 없습니다."));
        projectRepository.delete(item);
    }

    private ProjectType parseOptionalType(String rawType) {
        if (!StringUtils.hasText(rawType)) {
            return null;
        }
        try {
            return ProjectType.valueOf(rawType.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "프로젝트 유형은 DEV 또는 INFRA만 허용됩니다.",
                    List.of(new ErrorResponse.FieldError("type", "DEV 또는 INFRA 값을 입력해 주세요."))
            );
        }
    }

    private void validateDateRange(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null && endDate.isBefore(startDate)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "종료일은 시작일보다 빠를 수 없습니다.",
                    List.of(new ErrorResponse.FieldError("endDate", "종료일은 시작일 이후여야 합니다."))
            );
        }
    }

    private void ensureUniqueSlug(String slug, Long excludeId) {
        boolean duplicated = excludeId == null
                ? projectRepository.existsBySlug(slug)
                : projectRepository.existsBySlugAndIdNot(slug, excludeId);
        if (duplicated) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_RESOURCE,
                    "이미 사용 중인 프로젝트 slug입니다.",
                    List.of(new ErrorResponse.FieldError("slug", "이미 존재하는 slug입니다."))
            );
        }
    }

    private PageRequest toPageRequest(int page, int size, int maxSize) {
        int clampedPage = Math.max(page, 1);
        int clampedSize = Math.min(Math.max(size, 1), maxSize);
        return PageRequest.of(clampedPage - 1, clampedSize);
    }
}
