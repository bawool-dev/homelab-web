import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { DiaryItem, DiaryMood, ErrorResponse, ScheduleItem, TodoItem, TodoPriority } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { LoadingView } from '../../components/common/StateViews';
import { getLocalToday, shiftMonth } from '../../utils/dateUtils';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const DIARY_MOOD_META: Record<DiaryMood, { label: string; emoji: string; badgeClass: string }> = {
  GREAT: { label: '최고', emoji: '✨', badgeClass: 'bg-[#FBF4E2] text-[#8E6914] border-[#EAD59B]' },
  GOOD: { label: '좋음', emoji: '🌿', badgeClass: 'bg-[#EEF4EF] text-[#3F6B46] border-[#C5DBC8]' },
  CALM: { label: '차분', emoji: '☕', badgeClass: 'bg-[#F4EFE6] text-[#62574D] border-[#DDD2C2]' },
  TIRED: { label: '피곤', emoji: '🌙', badgeClass: 'bg-[#EEF1F7] text-[#4C5B7A] border-[#CED6E6]' },
  STRESSED: { label: '바쁨', emoji: '🔥', badgeClass: 'bg-[#FCEEE9] text-[#B84734] border-[#F3C8BC]' },
};

const TODO_PRIORITY_META: Record<TodoPriority, { label: string; badgeClass: string }> = {
  HIGH: { label: '높음', badgeClass: 'bg-[#FCEEE9] text-[#B84734] border-[#F3C8BC]' },
  MEDIUM: { label: '보통', badgeClass: 'bg-[#FBF4E2] text-[#8E6914] border-[#EAD59B]' },
  LOW: { label: '낮음', badgeClass: 'bg-[#EEF4EF] text-[#3F6B46] border-[#C5DBC8]' },
};

function getMonthBounds(ym: string): { from: string; to: string; year: number; monthIndex: number; daysInMonth: number } {
  const [yStr, mStr] = ym.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return {
    from: `${ym}-01`,
    to: `${ym}-${String(daysInMonth).padStart(2, '0')}`,
    year,
    monthIndex,
    daysInMonth,
  };
}

function toDatetimeLocalValue(iso: string): string {
  return iso.slice(0, 16);
}

function formatTimeRange(item: ScheduleItem): string {
  const startDate = item.startAt.slice(0, 10);
  const endDate = item.endAt.slice(0, 10);
  if (item.allDay) {
    return startDate === endDate ? `${startDate} (종일)` : `${startDate} ~ ${endDate} (종일)`;
  }
  const startTime = item.startAt.slice(11, 16);
  const endTime = item.endAt.slice(11, 16);
  if (startDate === endDate) {
    return `${startDate} ${startTime} ~ ${endTime}`;
  }
  return `${startDate} ${startTime} ~ ${endDate} ${endTime}`;
}

function scheduleCoversDate(item: ScheduleItem, dateStr: string): boolean {
  const startDate = item.startAt.slice(0, 10);
  const endDate = item.endAt.slice(0, 10);
  if (startDate > dateStr) return false;
  if (startDate === dateStr) return true;
  // 자정(00:00:00)에 정확히 종료되는 일정은 다음 날 칸에 표시하지 않음 (#3)
  return endDate > dateStr || (endDate === dateStr && item.endAt.slice(11, 19) > '00:00:00');
}

export function AdminSchedulePage() {
  const navigate = useNavigate();
  const today = getLocalToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [diaries, setDiaries] = useState<DiaryItem[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [togglingTodoId, setTogglingTodoId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorResponse | null>(null);
  const fetchSeqRef = useRef(0);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ScheduleItem | null>(null);
  const [title, setTitle] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [startDateInput, setStartDateInput] = useState(today);
  const [endDateInput, setEndDateInput] = useState(today);
  const [startAtInput, setStartAtInput] = useState(`${today}T09:00`);
  const [endAtInput, setEndAtInput] = useState(`${today}T10:00`);
  const [memo, setMemo] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<ErrorResponse | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ScheduleItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<ErrorResponse | null>(null);

  const bounds = useMemo(() => getMonthBounds(month), [month]);

  const fetchSchedules = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const [scheduleData, diaryData] = await Promise.all([
        adminApi.getSchedules({ from: bounds.from, to: bounds.to }),
        adminApi.getDiaries({ month }),
      ]);
      if (seq !== fetchSeqRef.current) return;
      setSchedules(scheduleData);
      setDiaries(diaryData);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      setError(extractApiError(err));
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [bounds.from, bounds.to, month]);

  useEffect(() => {
    void fetchSchedules();
  }, [fetchSchedules]);

  // TODO 목록은 월 이동마다 중복 호출하지 않고 마운트 시 1회 로드
  useEffect(() => {
    let active = true;
    adminApi
      .getTodos()
      .then((todoData) => {
        if (active) setTodos(todoData);
      })
      .catch(() => {
        // 일정·다이어리 오류 표시는 fetchSchedules가 담당
      });
    return () => {
      active = false;
    };
  }, []);

  const monthTodos = useMemo(() => {
    return todos.filter(
      (item) => item.dueDate !== null && item.dueDate >= bounds.from && item.dueDate <= bounds.to,
    );
  }, [todos, bounds.from, bounds.to]);

  const diariesByDate = useMemo(() => {
    const map = new Map<string, DiaryItem[]>();
    for (const diary of diaries) {
      const list = map.get(diary.entryDate) ?? [];
      list.push(diary);
      map.set(diary.entryDate, list);
    }
    return map;
  }, [diaries]);

  const todosByDate = useMemo(() => {
    const map = new Map<string, TodoItem[]>();
    for (const todo of monthTodos) {
      if (!todo.dueDate) continue;
      const list = map.get(todo.dueDate) ?? [];
      list.push(todo);
      map.set(todo.dueDate, list);
    }
    return map;
  }, [monthTodos]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(bounds.year, bounds.monthIndex, 1).getDay();
    const cells: Array<{ dateStr: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateStr: null, day: null });
    }
    for (let d = 1; d <= bounds.daysInMonth; d++) {
      const dateStr = `${month}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateStr: null, day: null });
    }
    return cells;
  }, [bounds.year, bounds.monthIndex, bounds.daysInMonth, month]);

  const visibleSchedules = useMemo(() => {
    if (!selectedDate) return schedules;
    return schedules.filter((item) => scheduleCoversDate(item, selectedDate));
  }, [schedules, selectedDate]);

  const visibleTodos = useMemo(() => {
    if (!selectedDate) return monthTodos;
    return todosByDate.get(selectedDate) ?? [];
  }, [monthTodos, todosByDate, selectedDate]);

  const visibleDiaries = useMemo(() => {
    if (!selectedDate) return diaries;
    return diariesByDate.get(selectedDate) ?? [];
  }, [diaries, diariesByDate, selectedDate]);

  const handleToggleTodo = async (todo: TodoItem) => {
    setTogglingTodoId(todo.id);
    setError(null);
    try {
      const updated = await adminApi.toggleTodo(todo.id, !todo.done);
      setTodos((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setTogglingTodoId(null);
    }
  };

  const openCreateModal = (baseDate?: string) => {
    const date = baseDate ?? selectedDate ?? today;
    setEditingItem(null);
    setTitle('');
    setAllDay(false);
    setStartDateInput(date);
    setEndDateInput(date);
    setStartAtInput(`${date}T10:00`);
    setEndAtInput(`${date}T11:00`);
    setMemo('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: ScheduleItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setAllDay(item.allDay);
    setStartDateInput(item.startAt.slice(0, 10));
    setEndDateInput(item.endAt.slice(0, 10));
    setStartAtInput(toDatetimeLocalValue(item.startAt));
    setEndAtInput(toDatetimeLocalValue(item.endAt));
    setMemo(item.memo || '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const normalizeDatetime = (val: string) => (val.length === 16 ? `${val}:00` : val);
    const startAt = allDay ? `${startDateInput}T00:00:00` : normalizeDatetime(startAtInput);
    const endAt = allDay ? `${endDateInput}T23:59:59` : normalizeDatetime(endAtInput);

    try {
      const payload = {
        title: title.trim(),
        startAt,
        endAt,
        allDay,
        memo: memo.trim() || null,
      };
      if (editingItem) {
        await adminApi.updateSchedule(editingItem.id, payload);
      } else {
        await adminApi.createSchedule(payload);
      }
      setModalOpen(false);
      await fetchSchedules();
    } catch (err) {
      setFormError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAllDay = (checked: boolean) => {
    if (checked) {
      // 시간 지정에서 변경한 날짜를 종일 날짜 입력으로 그대로 이어받음 (#7)
      if (startAtInput.length >= 10) setStartDateInput(startAtInput.slice(0, 10));
      if (endAtInput.length >= 10) setEndDateInput(endAtInput.slice(0, 10));
    } else {
      const startTime = startAtInput.length >= 16 ? startAtInput.slice(11, 16) : '10:00';
      const endTime = endAtInput.length >= 16 ? endAtInput.slice(11, 16) : '11:00';
      if (startDateInput) setStartAtInput(`${startDateInput}T${startTime}`);
      if (endDateInput) setEndAtInput(`${endDateInput}T${endTime}`);
    }
    setAllDay(checked);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await adminApi.deleteSchedule(deleteTarget.id);
      setDeleteTarget(null);
      await fetchSchedules();
    } catch (err) {
      setDeleteError(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageMeta title="개인 일정 관리" />

      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C78F1C]">
            Personal Studio · Schedule
          </p>
          <h1 className="font-display text-2xl font-extrabold text-[#2B2520]">일정 관리</h1>
          <p className="mt-0.5 text-xs text-[#7A6E63]">
            월간 캘린더에서 일정·TODO 마감·다이어리 기분을 한눈에 보고 클릭해 바로 이동하세요.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#2B2520] px-4 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#C78F1C]"
        >
          <Plus className="h-4 w-4" />
          일정 추가
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] p-4 text-xs text-[#B84734]">
          <p className="font-bold">{error.message}</p>
        </div>
      )}

      {/* Calendar Card */}
      <section className="rounded-3xl border border-[#E8DFD3] bg-white p-4 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)] sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedDate(null);
                setMonth((prev) => shiftMonth(prev, -1));
              }}
              aria-label="이전 달"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2D6C5] bg-[#FAF8F3] text-[#4A4038] hover:bg-[#EFE7DA]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="font-display text-lg font-extrabold text-[#2B2520]">
              {month.replace('-', '년 ')}월
            </h2>
            <button
              type="button"
              onClick={() => {
                setSelectedDate(null);
                setMonth((prev) => shiftMonth(prev, 1));
              }}
              aria-label="다음 달"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2D6C5] bg-[#FAF8F3] text-[#4A4038] hover:bg-[#EFE7DA]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="rounded-full border border-[#E2D6C5] bg-[#FAF8F3] px-3 py-1 text-xs font-semibold text-[#62574D] hover:bg-[#EFE7DA]"
              >
                월 전체 보기
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMonth(today.slice(0, 7));
                setSelectedDate(today);
              }}
              className="rounded-full border border-[#EAD59B] bg-[#FBF4E2] px-3 py-1 text-xs font-semibold text-[#8E6914] hover:bg-[#F5E7C4]"
            >
              오늘
            </button>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#7A6E63]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#5B8A68]" />
            종일 일정
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#D99B26]" />
            시간 일정
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#E06D53]" />
            TODO 마감
          </span>
          <span className="inline-flex items-center gap-1">
            <span>✨🌿☕🌙🔥</span>
            다이어리 기분
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day, idx) => (
            <div
              key={day}
              className={`py-1.5 text-[11px] font-bold ${
                idx === 0 ? 'text-[#C85A42]' : idx === 6 ? 'text-[#4C6E91]' : 'text-[#8C7E71]'
              }`}
            >
              {day}
            </div>
          ))}

          {calendarCells.map((cell, idx) => {
            if (!cell.dateStr || cell.day === null) {
              return <div key={`empty-${idx}`} className="min-h-[72px] rounded-2xl bg-[#FAF8F3]/40 sm:min-h-[90px]" />;
            }
            const daySchedules = schedules.filter((item) => scheduleCoversDate(item, cell.dateStr!));
            const dayTodos = todosByDate.get(cell.dateStr) ?? [];
            const dayDiaries = diariesByDate.get(cell.dateStr) ?? [];
            const primaryDiary = dayDiaries[0] ?? null;
            const moodMeta = primaryDiary?.mood ? DIARY_MOOD_META[primaryDiary.mood] : null;
            const combinedPills: Array<{ key: string; label: string; className: string }> = [
              ...daySchedules.map((ev) => ({
                key: `s-${ev.id}`,
                label: ev.title,
                className: ev.allDay
                  ? 'bg-[#EEF4EF] text-[#3F6B46]'
                  : 'bg-[#FBF4E2] text-[#8E6914]',
              })),
              ...dayTodos.map((td) => ({
                key: `t-${td.id}`,
                label: `${td.done ? '✓' : '☐'} ${td.title}`,
                className: td.done
                  ? 'bg-[#F4EFE6] text-[#9B8E80] line-through'
                  : 'bg-[#FCEEE9] text-[#B84734]',
              })),
            ];
            const isToday = cell.dateStr === today;
            const isSelected = cell.dateStr === selectedDate;
            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(isSelected ? null : cell.dateStr)}
                className={`flex min-h-[72px] flex-col items-start justify-between rounded-2xl border p-1.5 text-left transition-all sm:min-h-[90px] sm:p-2 ${
                  isSelected
                    ? 'border-[#2B2520] bg-[#FAF8F3] ring-1 ring-[#2B2520]'
                    : isToday
                      ? 'border-[#EAD59B] bg-[#FBF4E2]/65 hover:border-[#C78F1C]'
                      : 'border-[#EFE7DA] bg-white hover:border-[#D4C6B4] hover:bg-[#FAF8F3]/60'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                      isToday ? 'bg-[#2B2520] text-white' : 'text-[#4A4038]'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {primaryDiary && (
                    <span
                      title={`다이어리: ${primaryDiary.title}${moodMeta ? ` (${moodMeta.label})` : ''}`}
                      className="inline-flex items-center gap-0.5 rounded-full bg-[#FAF8F3] px-1 py-0.5 text-[11px] leading-none"
                    >
                      <span>{moodMeta ? moodMeta.emoji : '📝'}</span>
                      {dayDiaries.length > 1 && (
                        <span className="font-mono text-[9px] font-bold text-[#8C7E71]">
                          {dayDiaries.length}
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <div className="mt-1 w-full space-y-0.5">
                  {combinedPills.slice(0, 2).map((pill) => (
                    <div
                      key={pill.key}
                      className={`truncate rounded-md px-1 py-0.5 text-[10px] font-semibold ${pill.className}`}
                    >
                      {pill.label}
                    </div>
                  ))}
                  {combinedPills.length > 2 && (
                    <div className="px-1 font-mono text-[9.5px] font-semibold text-[#8C7E71]">
                      +{combinedPills.length - 2}건
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Date / Month Unified Activity List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-extrabold text-[#2B2520]">
            {selectedDate ? `${selectedDate} 기록 모아보기` : `${month.replace('-', '년 ')}월 전체 기록`}
            <span className="ml-2 font-mono text-xs font-semibold text-[#8C7E71]">
              일정 {visibleSchedules.length} · TODO {visibleTodos.length} · 다이어리 {visibleDiaries.length}
            </span>
          </h3>
          {selectedDate && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => openCreateModal(selectedDate)}
                className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-white px-3 py-1 text-xs font-semibold text-[#2B2520] hover:border-[#C78F1C]"
              >
                <Plus className="h-3.5 w-3.5" />
                일정 추가
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/todos', { state: { newDueDate: selectedDate } })}
                className="inline-flex items-center gap-1 rounded-full border border-[#F3C8BC] bg-[#FCEEE9]/70 px-3 py-1 text-xs font-semibold text-[#B84734] hover:bg-[#FCEEE9]"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                TODO 추가
              </button>
              {visibleDiaries.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    navigate('/admin/diary', {
                      state: {
                        selectDiaryId: visibleDiaries[0].id,
                        selectMonth: visibleDiaries[0].entryDate.slice(0, 7),
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-[#C5DBC8] bg-[#EEF4EF]/80 px-3 py-1 text-xs font-semibold text-[#3F6B46] hover:bg-[#EEF4EF]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  다이어리 보기
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/admin/diary', { state: { newEntryDate: selectedDate } })}
                  className="inline-flex items-center gap-1 rounded-full border border-[#C5DBC8] bg-[#EEF4EF]/80 px-3 py-1 text-xs font-semibold text-[#3F6B46] hover:bg-[#EEF4EF]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  다이어리 쓰기
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <LoadingView label="캘린더 기록 불러오는 중..." />
        ) : visibleSchedules.length === 0 && visibleTodos.length === 0 && visibleDiaries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#DFD4C4] bg-white/80 px-5 py-10 text-center">
            <CalendarDays className="mx-auto h-7 w-7 text-[#C4B7A6]" />
            <p className="mt-2 text-sm font-semibold text-[#62574D]">
              등록된 일정·TODO·다이어리가 없습니다.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 1) 일정 */}
            {visibleSchedules.length > 0 && (
              <div className="space-y-2.5">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#8E6914]">
                  <CalendarDays className="h-3.5 w-3.5" />
                  일정 ({visibleSchedules.length})
                </p>
                {visibleSchedules.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-3xl border border-[#E8DFD3] bg-white p-4 shadow-[0_6px_20px_-14px_rgba(64,48,34,0.14)] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                            item.allDay
                              ? 'bg-[#EEF4EF] text-[#3F6B46]'
                              : 'bg-[#FBF4E2] text-[#8E6914]'
                          }`}
                        >
                          {item.allDay ? '종일' : '시간 지정'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-xs text-[#7A6E63]">
                          <Clock className="h-3.5 w-3.5" />
                          {formatTimeRange(item)}
                        </span>
                      </div>
                      <h4 className="font-display text-sm font-extrabold text-[#2B2520]">{item.title}</h4>
                      {item.memo && (
                        <p className="whitespace-pre-line text-xs leading-relaxed text-[#62574D]">{item.memo}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#4A4038] hover:bg-[#EFE7DA]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(item);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-3 py-1.5 text-xs font-semibold text-[#B84734] hover:bg-[#F8DDD4]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        삭제
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 2) TODO (마감일 기준) */}
            {visibleTodos.length > 0 && (
              <div className="space-y-2.5">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#B84734]">
                  <CheckSquare className="h-3.5 w-3.5" />
                  할 일 · TODO ({visibleTodos.length})
                </p>
                {visibleTodos.map((todo) => {
                  const priorityMeta = TODO_PRIORITY_META[todo.priority];
                  return (
                    <div
                      key={todo.id}
                      className="flex items-center justify-between gap-3 rounded-3xl border border-[#F3C8BC]/80 bg-white p-4 shadow-[0_6px_20px_-14px_rgba(64,48,34,0.12)] transition-colors hover:border-[#E06D53]"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <button
                          type="button"
                          disabled={togglingTodoId === todo.id}
                          onClick={() => void handleToggleTodo(todo)}
                          aria-label={todo.done ? '미완료로 변경' : '완료 처리'}
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors disabled:opacity-50 ${
                            todo.done
                              ? 'border-[#5B8A68] bg-[#5B8A68] text-white'
                              : 'border-[#D4C6B4] bg-[#FAF8F3] hover:border-[#5B8A68]'
                          }`}
                        >
                          {todo.done && <Check className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/admin/todos', { state: { selectTodoId: todo.id } })}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${priorityMeta.badgeClass}`}>
                              {priorityMeta.label}
                            </span>
                            {todo.dueDate && (
                              <span className="font-mono text-[11px] text-[#8C7E71]">
                                마감 {todo.dueDate}
                              </span>
                            )}
                            {todo.done && (
                              <span className="rounded-full bg-[#EEF4EF] px-2 py-0.5 text-[10px] font-bold text-[#3F6B46]">
                                완료
                              </span>
                            )}
                          </div>
                          <p
                            className={`mt-1 text-sm font-bold ${
                              todo.done ? 'text-[#9B8E80] line-through' : 'text-[#2B2520]'
                            }`}
                          >
                            {todo.title}
                          </p>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/admin/todos', { state: { selectTodoId: todo.id } })}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2D6C5] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#4A4038] hover:border-[#E06D53] hover:text-[#B84734]"
                      >
                        <span>보기</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 3) 다이어리 (기분 & 글 바로가기) */}
            {visibleDiaries.length > 0 && (
              <div className="space-y-2.5">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#3F6B46]">
                  <BookOpen className="h-3.5 w-3.5" />
                  다이어리 ({visibleDiaries.length})
                </p>
                {visibleDiaries.map((diary) => {
                  const moodMeta = diary.mood ? DIARY_MOOD_META[diary.mood] : null;
                  return (
                    <button
                      key={diary.id}
                      type="button"
                      onClick={() =>
                        navigate('/admin/diary', {
                          state: {
                            selectDiaryId: diary.id,
                            selectMonth: diary.entryDate.slice(0, 7),
                          },
                        })
                      }
                      className="flex w-full items-start justify-between gap-3 rounded-3xl border border-[#C5DBC8]/90 bg-white p-4 text-left shadow-[0_6px_20px_-14px_rgba(64,48,34,0.12)] transition-all hover:border-[#5B8A68] hover:bg-[#FAF8F3]/60"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {moodMeta ? (
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${moodMeta.badgeClass}`}>
                              <span>{moodMeta.emoji}</span>
                              <span>{moodMeta.label}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-[#FAF8F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#6E6257]">
                              📝 기록
                            </span>
                          )}
                          <span className="font-mono text-xs text-[#7A6E63]">{diary.entryDate}</span>
                        </div>
                        <h4 className="font-display text-sm font-extrabold text-[#2B2520]">
                          {diary.title}
                        </h4>
                        {diary.content && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-[#62574D]">
                            {diary.content}
                          </p>
                        )}
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#C5DBC8] bg-[#EEF4EF]/80 px-3 py-1.5 text-xs font-semibold text-[#3F6B46]">
                        <span>글 보기</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2520]/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-[#E8DFD3] bg-[#FAF8F3] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#2B2520]">
                {editingItem ? '일정 수정' : '새 일정 등록'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-[#8C7E71] hover:bg-[#EFE7DA] hover:text-[#2B2520]"
                aria-label="닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] p-3 text-xs text-[#B84734]">
                <p className="font-bold">{formError.message}</p>
                {formError.errors.length > 0 && (
                  <ul className="mt-1 list-disc pl-4">
                    {formError.errors.map((fe, idx) => (
                      <li key={idx}>{fe.reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#4A4038]">일정 제목 *</label>
              <input
                type="text"
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: Proxmox 백업 점검 / 프로젝트 미팅"
                className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#4A4038]">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => handleToggleAllDay(e.target.checked)}
                className="h-4 w-4 rounded border-[#D4C6B4] accent-[#2B2520]"
              />
              종일 일정
            </label>

            {allDay ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#4A4038]">시작일 *</label>
                  <input
                    type="date"
                    required
                    value={startDateInput}
                    onChange={(e) => setStartDateInput(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A4038]">종료일 *</label>
                  <input
                    type="date"
                    required
                    value={endDateInput}
                    onChange={(e) => setEndDateInput(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#4A4038]">시작 시각 *</label>
                  <input
                    type="datetime-local"
                    required
                    value={startAtInput}
                    onChange={(e) => setStartAtInput(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A4038]">종료 시각 *</label>
                  <input
                    type="datetime-local"
                    required
                    value={endAtInput}
                    onChange={(e) => setEndAtInput(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#4A4038]">메모</label>
              <textarea
                rows={3}
                maxLength={5000}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="장소, 준비물, 참고 링크 등 (선택)"
                className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white p-3 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-semibold text-[#4A4038] hover:bg-[#EFE7DA]"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#2B2520] px-5 py-2 text-xs font-semibold text-white hover:bg-[#5B8A68] disabled:opacity-50"
              >
                {saving ? '저장 중...' : editingItem ? '수정 저장' : '일정 등록'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="일정을 삭제할까요?"
        description={deleteTarget ? `"${deleteTarget.title}" 일정이 삭제됩니다.` : undefined}
        confirmLabel="삭제"
        danger
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          setDeleteError(null);
          setDeleteTarget(null);
        }}
      >
        {deleteError && (
          <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] p-3 text-xs font-semibold text-[#B84734]">
            {deleteError.message}
          </div>
        )}
      </ConfirmModal>
    </div>
  );
}
