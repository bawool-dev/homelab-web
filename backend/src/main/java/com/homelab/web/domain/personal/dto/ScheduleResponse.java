package com.homelab.web.domain.personal.dto;

import com.homelab.web.domain.personal.Schedule;

import java.time.LocalDateTime;

public record ScheduleResponse(
        Long id,
        String title,
        LocalDateTime startAt,
        LocalDateTime endAt,
        boolean allDay,
        String memo,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static ScheduleResponse from(Schedule schedule) {
        return new ScheduleResponse(
                schedule.getId(),
                schedule.getTitle(),
                schedule.getStartAt(),
                schedule.getEndAt(),
                schedule.isAllDay(),
                schedule.getMemo(),
                schedule.getCreatedAt(),
                schedule.getUpdatedAt()
        );
    }
}
