package com.homelab.web.domain.media;

import com.homelab.web.domain.media.dto.MediaResponse;
import com.homelab.web.domain.post.Post;
import com.homelab.web.domain.post.PostRepository;
import com.homelab.web.domain.project.Project;
import com.homelab.web.domain.project.ProjectRepository;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import com.homelab.web.global.error.ErrorResponse;
import com.homelab.web.global.response.PageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class MediaService {

    private final MediaRepository mediaRepository;
    private final PostRepository postRepository;
    private final ProjectRepository projectRepository;
    private final ImageFileValidator imageFileValidator;
    private final LocalFileStorage localFileStorage;

    public MediaService(
            MediaRepository mediaRepository,
            PostRepository postRepository,
            ProjectRepository projectRepository,
            ImageFileValidator imageFileValidator,
            LocalFileStorage localFileStorage
    ) {
        this.mediaRepository = mediaRepository;
        this.postRepository = postRepository;
        this.projectRepository = projectRepository;
        this.imageFileValidator = imageFileValidator;
        this.localFileStorage = localFileStorage;
    }

    @Transactional(readOnly = true)
    public PageResponse<MediaResponse> list(int page, int size) {
        int safePage = Math.max(page, 1);
        int safeSize = Math.min(Math.max(size, 1), 100);

        Page<Media> mediaPage = mediaRepository.findAllByOrderByCreatedAtDescIdDesc(
                PageRequest.of(safePage - 1, safeSize)
        );
        List<Long> mediaIds = mediaPage.getContent().stream().map(Media::getId).toList();
        Map<Long, Long> usageCounts = collectUsageCounts(mediaIds);

        Page<MediaResponse> mapped = mediaPage.map(
                m -> MediaResponse.from(m, usageCounts.getOrDefault(m.getId(), 0L))
        );
        return PageResponse.from(mapped);
    }

    @Transactional
    public MediaResponse upload(MultipartFile file) {
        ImageFileValidator.ValidatedImage validated = imageFileValidator.validate(file);
        LocalFileStorage.StoredFile stored = localFileStorage.store(file, validated.extension());

        // DB 저장이 실패/롤백될 경우 방금 저장한 고아 파일 정리
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        localFileStorage.deleteQuietly(stored.relativePath());
                    }
                }
            });
        }

        Media saved = mediaRepository.save(new Media(
                validated.sanitizedOriginalName(),
                stored.storedName(),
                stored.relativePath(),
                validated.contentType(),
                validated.fileSize()
        ));
        return MediaResponse.from(saved, 0L);
    }

    @Transactional
    public void delete(Long id, boolean force) {
        Media media = getEntity(id);

        List<Post> referencingPosts = postRepository.findByThumbnailId(id);
        List<Project> referencingProjects = projectRepository.findByThumbnailId(id);

        if (!force && (!referencingPosts.isEmpty() || !referencingProjects.isEmpty())) {
            List<ErrorResponse.FieldError> refs = new ArrayList<>();
            for (Post post : referencingPosts) {
                refs.add(new ErrorResponse.FieldError("post:" + post.getId(), "[게시글] " + post.getTitle()));
            }
            for (Project project : referencingProjects) {
                refs.add(new ErrorResponse.FieldError("project:" + project.getId(), "[프로젝트] " + project.getTitle()));
            }
            throw new BusinessException(
                    ErrorCode.MEDIA_IN_USE,
                    "대표 이미지로 사용 중인 파일입니다. 확인 후 삭제해 주세요.",
                    refs
            );
        }

        if (!referencingPosts.isEmpty()) {
            postRepository.clearThumbnailByMediaId(id);
        }
        if (!referencingProjects.isEmpty()) {
            projectRepository.clearThumbnailByMediaId(id);
        }

        String filePath = media.getFilePath();
        mediaRepository.delete(media);

        // DB 트랜잭션 커밋 완료 후 디스크 파일 삭제 (롤백 시 파일 유실 방지)
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    localFileStorage.deleteQuietly(filePath);
                }
            });
        } else {
            localFileStorage.deleteQuietly(filePath);
        }
    }

    @Transactional(readOnly = true)
    public Media getEntity(Long id) {
        return mediaRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "이미지를 찾을 수 없습니다."));
    }

    @Transactional(readOnly = true)
    public Media findOptionalEntity(Long id) {
        if (id == null) {
            return null;
        }
        return mediaRepository.findById(id)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.VALIDATION_ERROR,
                        "존재하지 않는 대표 이미지입니다.",
                        List.of(new ErrorResponse.FieldError("thumbnailId", "존재하지 않는 이미지 ID입니다."))
                ));
    }

    private Map<Long, Long> collectUsageCounts(List<Long> mediaIds) {
        Map<Long, Long> counts = new HashMap<>();
        if (mediaIds.isEmpty()) {
            return counts;
        }
        for (Object[] row : postRepository.countByThumbnailIds(mediaIds)) {
            counts.merge((Long) row[0], (Long) row[1], Long::sum);
        }
        for (Object[] row : projectRepository.countByThumbnailIds(mediaIds)) {
            counts.merge((Long) row[0], (Long) row[1], Long::sum);
        }
        return counts;
    }
}
