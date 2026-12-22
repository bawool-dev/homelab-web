package com.homelab.web.domain.personal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public record ScheduleRequest(
        @NotBlank(message = "일정 제목은 필수입니다.")
        @Size(max = 200, message = "일정 제목은 200자 이하로 입력해 주세요.")
        String title,

        @NotNull(message = "시작 시각은 필수입니다.")
        LocalDateTime startAt,

        @NotNull(message = "종료 시각은 필수입니다.")
        LocalDateTime endAt,

        boolean allDay,

        @Size(max = 5000, message = "메모는 5000자 이하로 입력해 주세요.")
        String memo
) {
}
