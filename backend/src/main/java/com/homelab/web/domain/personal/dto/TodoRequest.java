package com.homelab.web.domain.personal.dto;

import com.homelab.web.domain.personal.TodoPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record TodoRequest(
        @NotBlank(message = "할 일 제목은 필수입니다.")
        @Size(max = 200, message = "할 일 제목은 200자 이하로 입력해 주세요.")
        String title,

        LocalDate dueDate,

        TodoPriority priority,

        Boolean done
) {
}
