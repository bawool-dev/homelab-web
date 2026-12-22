package com.homelab.web.domain.personal.dto;

import com.homelab.web.domain.personal.Diary;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record DiaryResponse(
        Long id,
        LocalDate entryDate,
        String title,
        String content,
        String mood,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static DiaryResponse from(Diary diary) {
        return new DiaryResponse(
                diary.getId(),
                diary.getEntryDate(),
                diary.getTitle(),
                diary.getContent(),
                diary.getMood(),
                diary.getCreatedAt(),
                diary.getUpdatedAt()
        );
    }
}
