package com.homelab.web.global.error;

import org.springframework.http.HttpStatus;

public enum ErrorCode {

    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "입력값이 올바르지 않습니다."),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "인증이 필요합니다."),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "아이디 또는 비밀번호가 올바르지 않습니다."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "FORBIDDEN", "접근 권한이 없습니다."),
    NOT_FOUND(HttpStatus.NOT_FOUND, "NOT_FOUND", "요청한 리소스를 찾을 수 없습니다."),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", "허용되지 않은 HTTP 메서드입니다."),
    DUPLICATE_RESOURCE(HttpStatus.CONFLICT, "DUPLICATE_RESOURCE", "이미 존재하는 값입니다."),
    CATEGORY_IN_USE(HttpStatus.CONFLICT, "CATEGORY_IN_USE", "게시글이 연결된 카테고리는 삭제할 수 없습니다."),
    MEDIA_IN_USE(HttpStatus.CONFLICT, "MEDIA_IN_USE", "대표 이미지로 사용 중인 파일입니다."),
    ACCOUNT_LOCKED(HttpStatus.LOCKED, "ACCOUNT_LOCKED", "로그인 시도 횟수를 초과했습니다. 잠시 후 다시 시도해 주세요."),
    AI_DISABLED(HttpStatus.SERVICE_UNAVAILABLE, "AI_DISABLED", "로컬 AI 엔진이 아직 활성화되지 않았습니다."),
    AI_BUSY(HttpStatus.TOO_MANY_REQUESTS, "AI_BUSY", "현재 다른 질문에 답변 중입니다. 잠시 후 다시 시도해 주세요."),
    AI_RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "AI_RATE_LIMITED", "오늘 AI 버디 질문 한도에 도달했습니다. 내일 다시 이용해 주세요."),
    AI_UNAVAILABLE(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "로컬 AI 추론 서버에 연결할 수 없습니다."),
    INTERNAL_SERVER_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_SERVER_ERROR", "서버 내부 오류가 발생했습니다.");

    private final HttpStatus status;
    private final String code;
    private final String defaultMessage;

    ErrorCode(HttpStatus status, String code, String defaultMessage) {
        this.status = status;
        this.code = code;
        this.defaultMessage = defaultMessage;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }

    public String getDefaultMessage() {
        return defaultMessage;
    }
}
