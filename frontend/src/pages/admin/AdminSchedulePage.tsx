import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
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
import type { ErrorResponse, ScheduleItem } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { LoadingView } from '../../components/common/StateViews';
import { getLocalToday, shiftMonth } from '../../utils/dateUtils';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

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
  const today = getLocalToday();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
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
      const data = await adminApi.getSchedules({ from: bounds.from, to: bounds.to });
      if (seq !== fetchSeqRef.current) return;
      setSchedules(data);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      setError(extractApiError(err));
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [bounds.from, bounds.to]);

  useEffect(() => {
    void fetchSchedules();
  }, [fetchSchedules]);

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
            월간 캘린더에서 날짜를 눌러 일정을 모아 보거나 새 일정을 바로 등록하세요.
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
              return <div key={`empty-${idx}`} className="min-h-[68px] rounded-2xl bg-[#FAF8F3]/40 sm:min-h-[82px]" />;
            }
            const dayItems = schedules.filter((item) => scheduleCoversDate(item, cell.dateStr!));
            const isToday = cell.dateStr === today;
            const isSelected = cell.dateStr === selectedDate;
            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(isSelected ? null : cell.dateStr)}
                className={`flex min-h-[68px] flex-col items-start justify-between rounded-2xl border p-1.5 text-left transition-all sm:min-h-[82px] sm:p-2 ${
                  isSelected
                    ? 'border-[#2B2520] bg-[#FAF8F3] ring-1 ring-[#2B2520]'
                    : isToday
                      ? 'border-[#EAD59B] bg-[#FBF4E2]/65 hover:border-[#C78F1C]'
                      : 'border-[#EFE7DA] bg-white hover:border-[#D4C6B4] hover:bg-[#FAF8F3]/60'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                    isToday ? 'bg-[#2B2520] text-white' : 'text-[#4A4038]'
                  }`}
                >
                  {cell.day}
                </span>
                <div className="mt-1 w-full space-y-0.5">
                  {dayItems.slice(0, 2).map((ev) => (
                    <div
                      key={ev.id}
                      className={`truncate rounded-md px-1 py-0.5 text-[10px] font-semibold ${
                        ev.allDay
                          ? 'bg-[#EEF4EF] text-[#3F6B46]'
                          : 'bg-[#FBF4E2] text-[#8E6914]'
                      }`}
                    >
                      {ev.title}
                    </div>
                  ))}
                  {dayItems.length > 2 && (
                    <div className="px-1 font-mono text-[9.5px] font-semibold text-[#8C7E71]">
                      +{dayItems.length - 2}건
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Schedule List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-extrabold text-[#2B2520]">
            {selectedDate ? `${selectedDate} 일정` : `${month.replace('-', '년 ')}월 전체 일정`}
            <span className="ml-2 font-mono text-xs font-semibold text-[#8C7E71]">
              {visibleSchedules.length}건
            </span>
          </h3>
          {selectedDate && (
            <button
              type="button"
              onClick={() => openCreateModal(selectedDate)}
              className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-white px-3 py-1 text-xs font-semibold text-[#2B2520] hover:border-[#7A9E7E]"
            >
              <Plus className="h-3.5 w-3.5" />이 날짜에 추가
            </button>
          )}
        </div>

        {loading ? (
          <LoadingView label="일정 불러오는 중..." />
        ) : visibleSchedules.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#DFD4C4] bg-white/80 px-5 py-10 text-center">
            <CalendarDays className="mx-auto h-7 w-7 text-[#C4B7A6]" />
            <p className="mt-2 text-sm font-semibold text-[#62574D]">등록된 일정이 없습니다.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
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
