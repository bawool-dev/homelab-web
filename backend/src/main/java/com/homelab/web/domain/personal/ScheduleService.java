package com.homelab.web.domain.personal;

import com.homelab.web.domain.personal.dto.ScheduleRequest;
import com.homelab.web.domain.personal.dto.ScheduleResponse;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import com.homelab.web.global.error.ErrorResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class ScheduleService {

    private final ScheduleRepository scheduleRepository;

    public ScheduleService(ScheduleRepository scheduleRepository) {
        this.scheduleRepository = scheduleRepository;
    }

    public List<ScheduleResponse> list(LocalDate from, LocalDate to) {
        if (from != null && to != null && to.isBefore(from)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "조회 종료일은 시작일보다 빠를 수 없습니다.",
                    List.of(new ErrorResponse.FieldError("to", "종료일은 시작일 이후여야 합니다."))
            );
        }
        LocalDateTime rangeStart = from != null ? from.atStartOfDay() : null;
        LocalDateTime rangeEnd = to != null ? to.atTime(LocalTime.MAX) : null;
        return scheduleRepository.findOverlapping(rangeStart, rangeEnd).stream()
                .map(ScheduleResponse::from)
                .toList();
    }

    @Transactional
    public ScheduleResponse create(ScheduleRequest request) {
        validateTimeRange(request.startAt(), request.endAt());
        Schedule saved = scheduleRepository.save(new Schedule(
                request.title().trim(),
                request.startAt(),
                request.endAt(),
                request.allDay(),
                normalizeMemo(request.memo())
        ));
        return ScheduleResponse.from(saved);
    }

    @Transactional
    public ScheduleResponse update(Long id, ScheduleRequest request) {
        validateTimeRange(request.startAt(), request.endAt());
        Schedule schedule = scheduleRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "일정을 찾을 수 없습니다."));
        schedule.update(
                request.title().trim(),
                request.startAt(),
                request.endAt(),
                request.allDay(),
                normalizeMemo(request.memo())
        );
        scheduleRepository.flush();
        return ScheduleResponse.from(schedule);
    }

    @Transactional
    public void delete(Long id) {
        Schedule schedule = scheduleRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "일정을 찾을 수 없습니다."));
        scheduleRepository.delete(schedule);
    }

    private void validateTimeRange(LocalDateTime startAt, LocalDateTime endAt) {
        if (endAt.isBefore(startAt)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "종료 시각은 시작 시각보다 빠를 수 없습니다.",
                    List.of(new ErrorResponse.FieldError("endAt", "종료 시각은 시작 시각과 같거나 이후여야 합니다."))
            );
        }
    }

    private String normalizeMemo(String memo) {
        return StringUtils.hasText(memo) ? memo.trim() : null;
    }
}
