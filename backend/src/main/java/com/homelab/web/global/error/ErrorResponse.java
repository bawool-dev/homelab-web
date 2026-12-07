package com.homelab.web.global.error;

import java.util.Collections;
import java.util.List;

public record ErrorResponse(
        String code,
        String message,
        List<FieldError> errors
) {

    public record FieldError(
            String field,
            String reason
    ) {
    }

    public static ErrorResponse of(ErrorCode errorCode) {
        return new ErrorResponse(errorCode.getCode(), errorCode.getDefaultMessage(), Collections.emptyList());
    }

    public static ErrorResponse of(ErrorCode errorCode, String message) {
        return new ErrorResponse(errorCode.getCode(), message, Collections.emptyList());
    }

    public static ErrorResponse of(ErrorCode errorCode, String message, List<FieldError> errors) {
        List<FieldError> safeErrors = errors == null ? Collections.emptyList() : List.copyOf(errors);
        return new ErrorResponse(errorCode.getCode(), message, safeErrors);
    }
}
