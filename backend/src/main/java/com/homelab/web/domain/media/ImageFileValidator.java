package com.homelab.web.domain.media;

import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import com.homelab.web.global.error.ErrorResponse;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class ImageFileValidator {

    public static final long MAX_FILE_SIZE = 5L * 1024 * 1024; // 5MB

    private static final Map<String, String> EXTENSION_TO_MIME = Map.of(
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "png", "image/png",
            "webp", "image/webp",
            "gif", "image/gif"
    );

    public record ValidatedImage(
            String sanitizedOriginalName,
            String extension,
            String contentType,
            long fileSize
    ) {
    }

    public ValidatedImage validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw validationError("업로드할 이미지 파일을 선택해 주세요.");
        }
        long size = file.getSize();
        if (size <= 0 || size > MAX_FILE_SIZE) {
            throw validationError("파일 크기는 1바이트 이상 5MB 이하여야 합니다.");
        }

        String sanitizedName = sanitizeFilename(file.getOriginalFilename());
        String ext = extractExtension(sanitizedName);
        String expectedMime = EXTENSION_TO_MIME.get(ext);
        if (expectedMime == null) {
            throw validationError("허용되지 않은 파일 확장자입니다. (jpg, jpeg, png, webp, gif만 허용)");
        }

        String detectedMime = detectMimeByMagicBytes(file);
        if (detectedMime == null || !detectedMime.equals(expectedMime)) {
            throw validationError("파일 내용이 이미지 형식과 일치하지 않습니다. (확장자 위조 또는 손상된 파일)");
        }

        String normalizedExt = "jpeg".equals(ext) ? "jpg" : ext;
        return new ValidatedImage(sanitizedName, normalizedExt, detectedMime, size);
    }

    private String sanitizeFilename(String originalFilename) {
        if (!StringUtils.hasText(originalFilename)) {
            return "image";
        }
        // 경로 구분자 및 상위 경로 탐색 문자 제거
        String base = originalFilename.replace("\\", "/");
        int lastSlash = base.lastIndexOf('/');
        if (lastSlash >= 0) {
            base = base.substring(lastSlash + 1);
        }
        base = base.replace("..", "").trim();
        if (!StringUtils.hasText(base)) {
            base = "image";
        }
        return base.length() > 255 ? base.substring(base.length() - 255) : base;
    }

    private String extractExtension(String filename) {
        int dotIdx = filename.lastIndexOf('.');
        if (dotIdx < 0 || dotIdx == filename.length() - 1) {
            return "";
        }
        return filename.substring(dotIdx + 1).toLowerCase(Locale.ROOT);
    }

    private String detectMimeByMagicBytes(MultipartFile file) {
        byte[] header = new byte[12];
        int read;
        try (InputStream is = file.getInputStream()) {
            read = is.readNBytes(header, 0, header.length);
        } catch (IOException ex) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "업로드 파일을 읽을 수 없습니다.");
        }

        if (read >= 3
                && (header[0] & 0xFF) == 0xFF
                && (header[1] & 0xFF) == 0xD8
                && (header[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (read >= 8
                && (header[0] & 0xFF) == 0x89
                && header[1] == 0x50
                && header[2] == 0x4E
                && header[3] == 0x47
                && header[4] == 0x0D
                && header[5] == 0x0A
                && header[6] == 0x1A
                && header[7] == 0x0A) {
            return "image/png";
        }
        if (read >= 6
                && header[0] == 'G' && header[1] == 'I' && header[2] == 'F'
                && header[3] == '8' && (header[4] == '7' || header[4] == '9') && header[5] == 'a') {
            return "image/gif";
        }
        if (read >= 12
                && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P') {
            return "image/webp";
        }
        return null;
    }

    private BusinessException validationError(String reason) {
        return new BusinessException(
                ErrorCode.VALIDATION_ERROR,
                reason,
                List.of(new ErrorResponse.FieldError("file", reason))
        );
    }
}
