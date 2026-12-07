package com.homelab.web.domain.media;

import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

@Component
public class LocalFileStorage {

    private static final Logger log = LoggerFactory.getLogger(LocalFileStorage.class);
    private static final DateTimeFormatter YEAR_MONTH = DateTimeFormatter.ofPattern("yyyy/MM");

    private final Path uploadRoot;
    private final Clock clock;

    public LocalFileStorage(
            @Value("${app.upload.dir:./uploads}") String uploadDir,
            Clock clock
    ) {
        this.uploadRoot = Path.of(uploadDir).toAbsolutePath().normalize();
        this.clock = clock;
    }

    public record StoredFile(String storedName, String relativePath) {
    }

    public StoredFile store(MultipartFile file, String extension) {
        String monthDir = LocalDate.now(clock).format(YEAR_MONTH);
        String storedName = UUID.randomUUID() + "." + extension;
        String relativePath = monthDir + "/" + storedName;

        Path targetPath = resolveSafely(relativePath);
        try {
            Files.createDirectories(targetPath.getParent());
            try (InputStream is = file.getInputStream()) {
                Files.copy(is, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
            return new StoredFile(storedName, relativePath);
        } catch (IOException ex) {
            log.error("파일 저장 실패: path={}", relativePath, ex);
            throw new BusinessException(ErrorCode.INTERNAL_SERVER_ERROR, "이미지 파일 저장에 실패했습니다.");
        }
    }

    public void deleteQuietly(String relativePath) {
        try {
            Path targetPath = resolveSafely(relativePath);
            Files.deleteIfExists(targetPath);
        } catch (Exception ex) {
            log.warn("디스크 파일 삭제 실패 (수동 정리 필요): path={}", relativePath, ex);
        }
    }

    public Path resolveSafely(String relativePath) {
        Path resolved = uploadRoot.resolve(relativePath).normalize();
        if (!resolved.startsWith(uploadRoot)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "잘못된 파일 경로입니다.");
        }
        return resolved;
    }

    public Path getUploadRoot() {
        return uploadRoot;
    }
}
