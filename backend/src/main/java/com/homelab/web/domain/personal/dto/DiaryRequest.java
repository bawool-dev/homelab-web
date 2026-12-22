package com.homelab.web.domain.personal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record DiaryRequest(
        @NotNull(message = "작성 날짜는 필수입니다.")
        LocalDate entryDate,

        @NotBlank(message = "제목은 필수입니다.")
        @Size(max = 200, message = "제목은 200자 이하로 입력해 주세요.")
        String title,

        @NotBlank(message = "내용은 필수입니다.")
        String content,

        @Size(max = 30, message = "기분 태그는 30자 이하로 입력해 주세요.")
        String mood
) {
}
