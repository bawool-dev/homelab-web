package com.homelab.web.domain.ai.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 관리자 전용 Private Local AI 비서 DTO 모음 (공개 AI 경로와 완전 분리).
 */
public final class AdminAiDtos {

    private AdminAiDtos() {
    }

    public record CaptureRequest(
            @NotBlank(message = "자연어 메모를 입력해 주세요.")
            @Size(max = 1000, message = "입력은 1,000자 이하로 작성해 주세요.")
            String text
    ) {
    }

    public record SuggestedSchedule(
            String title,
            LocalDateTime startAt,
            LocalDateTime endAt,
            boolean allDay,
            String memo
    ) {
    }

    public record SuggestedTodo(
            String title,
            LocalDate dueDate,
            String priority
    ) {
    }

    public record CaptureResponse(
            List<SuggestedSchedule> schedules,
            List<SuggestedTodo> todos,
            String note,
            String model
    ) {
    }

    public record WeeklyReviewRequest(
            @Min(value = 3, message = "기간은 최소 3일 이상이어야 합니다.")
            @Max(value = 30, message = "기간은 최대 30일 이하이어야 합니다.")
            Integer days
    ) {
    }

    public record WeeklyReviewResponse(
            LocalDate fromDate,
            LocalDate toDate,
            int diaryCount,
            int completedTodoCount,
            int openTodoCount,
            int scheduleCount,
            String markdown,
            String model
    ) {
    }

    public record PostDraftRequest(
            @NotBlank(message = "글 주제나 제목 아이디어를 입력해 주세요.")
            @Size(max = 120, message = "주제는 120자 이하로 입력해 주세요.")
            String topic,
            @NotBlank(message = "핵심 메모나 해결 과정을 입력해 주세요.")
            @Size(max = 2000, message = "메모는 2,000자 이하로 입력해 주세요.")
            String notes
    ) {
    }

    public record PostDraftResponse(
            String title,
            String summary,
            String markdown,
            String model
    ) {
    }

    public record LouisHistoryTurn(
            @NotBlank(message = "대화 역할은 필수입니다.")
            @Pattern(regexp = "^(user|assistant)$", message = "대화 역할은 user 또는 assistant만 허용됩니다.")
            String role,
            @NotBlank(message = "대화 내용은 필수입니다.")
            @Size(max = 1500, message = "대화 이력 항목은 1,500자 이하로 전달해 주세요.")
            String content
    ) {
    }

    public record LouisChatRequest(
            @NotBlank(message = "루이한테 물어볼 내용을 입력해 주세요.")
            @Size(max = 2000, message = "질문은 2,000자 이하로 입력해 주세요.")
            String message,
            @Size(max = 10, message = "대화 이력은 최대 10개까지 전달할 수 있습니다.")
            @Valid
            List<LouisHistoryTurn> history,
            Boolean includePersonalContext
    ) {
    }
}
