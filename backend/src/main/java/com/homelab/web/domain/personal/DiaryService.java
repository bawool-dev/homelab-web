package com.homelab.web.domain.personal;

import com.homelab.web.domain.personal.dto.DiaryRequest;
import com.homelab.web.domain.personal.dto.DiaryResponse;
import com.homelab.web.global.error.BusinessException;
import com.homelab.web.global.error.ErrorCode;
import com.homelab.web.global.error.ErrorResponse;
import com.homelab.web.global.validation.ValidationPatterns;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class DiaryService {

    private static final Set<String> ALLOWED_MOODS = Set.of("GREAT", "GOOD", "CALM", "TIRED", "STRESSED");

    private final DiaryRepository diaryRepository;

    public DiaryService(DiaryRepository diaryRepository) {
        this.diaryRepository = diaryRepository;
    }

    public List<DiaryResponse> list(String month, String keyword) {
        LocalDate fromDate = null;
        LocalDate toDate = null;
        if (StringUtils.hasText(month)) {
            try {
                YearMonth ym = YearMonth.parse(month.trim());
                fromDate = ym.atDay(1);
                toDate = ym.atEndOfMonth();
            } catch (DateTimeParseException ex) {
                throw new BusinessException(
                        ErrorCode.VALIDATION_ERROR,
                        "월 필터 형식이 올바르지 않습니다.",
                        List.of(new ErrorResponse.FieldError("month", "YYYY-MM 형식으로 입력해 주세요."))
                );
            }
        }
        String normalizedKeyword = ValidationPatterns.escapeLike(keyword);
        return diaryRepository.search(fromDate, toDate, normalizedKeyword).stream()
                .map(DiaryResponse::from)
                .toList();
    }

    public DiaryResponse get(Long id) {
        Diary diary = diaryRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "다이어리를 찾을 수 없습니다."));
        return DiaryResponse.from(diary);
    }

    @Transactional
    public DiaryResponse create(DiaryRequest request) {
        if (diaryRepository.existsByEntryDate(request.entryDate())) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_RESOURCE,
                    "해당 날짜의 다이어리가 이미 존재합니다.",
                    List.of(new ErrorResponse.FieldError("entryDate", "날짜당 1개의 다이어리만 작성할 수 있습니다."))
            );
        }
        String mood = normalizeMood(request.mood());
        Diary saved = diaryRepository.save(new Diary(
                request.entryDate(),
                request.title().trim(),
                request.content(),
                mood
        ));
        return DiaryResponse.from(saved);
    }

    @Transactional
    public DiaryResponse update(Long id, DiaryRequest request) {
        Diary diary = diaryRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "다이어리를 찾을 수 없습니다."));
        if (diaryRepository.existsByEntryDateAndIdNot(request.entryDate(), id)) {
            throw new BusinessException(
                    ErrorCode.DUPLICATE_RESOURCE,
                    "해당 날짜의 다이어리가 이미 존재합니다.",
                    List.of(new ErrorResponse.FieldError("entryDate", "다른 다이어리와 날짜가 중복됩니다."))
            );
        }
        String mood = normalizeMood(request.mood());
        diary.update(request.entryDate(), request.title().trim(), request.content(), mood);
        diaryRepository.flush();
        return DiaryResponse.from(diary);
    }

    @Transactional
    public void delete(Long id) {
        Diary diary = diaryRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "다이어리를 찾을 수 없습니다."));
        diaryRepository.delete(diary);
    }

    private String normalizeMood(String rawMood) {
        if (!StringUtils.hasText(rawMood)) {
            return null;
        }
        String normalized = rawMood.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_MOODS.contains(normalized)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "지원하지 않는 기분 태그입니다.",
                    List.of(new ErrorResponse.FieldError("mood", "GREAT, GOOD, CALM, TIRED, STRESSED 중 하나를 선택해 주세요."))
            );
        }
        return normalized;
    }
}
