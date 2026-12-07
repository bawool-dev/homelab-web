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
}
