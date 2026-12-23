package com.homelab.web.global.validation;

import org.springframework.util.StringUtils;

public final class ValidationPatterns {

    public static final String SLUG_REGEX = "^[a-z0-9]+(?:-[a-z0-9]+)*$";
    public static final String HTTP_URL_REGEX = "^https?://\\S+$";

    private ValidationPatterns() {
    }

    public static String blankToNull(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }

    /**
     * JPQL LIKE 검색 시 사용자 입력의 와일드카드(%, _, \)가 의도치 않게 동작하지 않도록 이스케이프합니다.
     */
    public static String escapeLike(String value) {
        String trimmed = blankToNull(value);
        if (trimmed == null) {
            return null;
        }
        return trimmed
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }
}
