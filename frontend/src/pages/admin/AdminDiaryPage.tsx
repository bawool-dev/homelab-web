import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { DiaryItem, DiaryMood, ErrorResponse } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { LoadingView } from '../../components/common/StateViews';
import { MarkdownViewer } from '../../components/markdown/MarkdownViewer';
import { getLocalMonth, getLocalToday, shiftMonth } from '../../utils/dateUtils';

const MOOD_OPTIONS: Array<{ value: DiaryMood; label: string; emoji: string; badgeClass: string }> = [
  { value: 'GREAT', label: '최고', emoji: '✨', badgeClass: 'bg-[#FBF4E2] text-[#8E6914] border-[#EAD59B]' },
  { value: 'GOOD', label: '좋음', emoji: '🌿', badgeClass: 'bg-[#EEF4EF] text-[#3F6B46] border-[#C5DBC8]' },
  { value: 'CALM', label: '차분', emoji: '☕', badgeClass: 'bg-[#F4EFE6] text-[#62574D] border-[#DDD2C2]' },
  { value: 'TIRED', label: '피곤', emoji: '🌙', badgeClass: 'bg-[#EEF1F7] text-[#4C5B7A] border-[#CED6E6]' },
  { value: 'STRESSED', label: '바쁨', emoji: '🔥', badgeClass: 'bg-[#FCEEE9] text-[#B84734] border-[#F3C8BC]' },
];

interface DiaryDraft {
  entryDate: string;
  title: string;
  content: string;
  mood: DiaryMood | null;
}

function findMoodMeta(mood: DiaryMood | null) {
  return MOOD_OPTIONS.find((item) => item.value === mood) ?? null;
}

export function AdminDiaryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialNavState = location.state as {
    selectDiaryId?: number;
    selectMonth?: string;
    newEntryDate?: string;
  } | null;
  const pendingSelectDiaryIdRef = useRef<number | null>(initialNavState?.selectDiaryId ?? null);
  const pendingNewEntryDateRef = useRef<string | null>(initialNavState?.newEntryDate ?? null);
  const [month, setMonth] = useState(
    () => initialNavState?.selectMonth ?? initialNavState?.newEntryDate?.slice(0, 7) ?? getLocalMonth(),
  );
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [diaries, setDiaries] = useState<DiaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorResponse | null>(null);
  const fetchSeqRef = useRef(0);

  const [selectedDiary, setSelectedDiary] = useState<DiaryItem | null>(null);
  const selectedId = selectedDiary?.id ?? null;
  const [entryDate, setEntryDate] = useState(getLocalToday);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<DiaryMood | null>('GOOD');
  const [previewMode, setPreviewMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<DiaryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<ErrorResponse | null>(null);

  const draftKey = selectedId ? `bwlab_draft_diary_${selectedId}` : 'bwlab_draft_diary_new';

  const fetchDiaries = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getDiaries({
        month: appliedSearch ? undefined : month,
        q: appliedSearch || undefined,
      });
      if (seq !== fetchSeqRef.current) return;
      setDiaries(data);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      setError(extractApiError(err));
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [month, appliedSearch]);

  useEffect(() => {
    void fetchDiaries();
  }, [fetchDiaries]);

  const applyEditorState = useCallback(
    (item: DiaryItem | null, ignoreDraft = false, defaultEntryDate?: string) => {
      const key = item ? `bwlab_draft_diary_${item.id}` : 'bwlab_draft_diary_new';
      const base: DiaryDraft = item
        ? {
            entryDate: item.entryDate,
            title: item.title,
            content: item.content,
            mood: item.mood,
          }
        : {
            entryDate: defaultEntryDate ?? getLocalToday(),
            title: '',
            content: '',
            mood: 'GOOD',
          };

      setSelectedDiary(item);
      setPreviewMode(false);
      setSavedNotice(null);
      setError(null);

      if (!ignoreDraft) {
        try {
          const raw = sessionStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<DiaryDraft>;
            const merged: DiaryDraft = { ...base, ...parsed };
            setEntryDate(merged.entryDate);
            setTitle(merged.title);
            setContent(merged.content);
            setMood(merged.mood);
            setDirty(true);
            setRestoredDraft(true);
            return;
          }
        } catch {
          // ignore malformed draft
        }
      }

      setEntryDate(base.entryDate);
      setTitle(base.title);
      setContent(base.content);
      setMood(base.mood);
      setDirty(false);
      setRestoredDraft(false);
    },
    [],
  );

  // 첫 진입 시 신규 임시저장본 복원 (임시저장본이 없으면 캘린더에서 선택한 날짜를 기본값으로 적용; StrictMode 이중 마운트 안전)
  useEffect(() => {
    if (pendingSelectDiaryIdRef.current !== null) return;
    applyEditorState(null, false, pendingNewEntryDateRef.current ?? undefined);
  }, [applyEditorState]);

  useEffect(() => {
    if (initialNavState?.newEntryDate && !initialNavState?.selectDiaryId) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [initialNavState?.newEntryDate, initialNavState?.selectDiaryId, navigate, location.pathname]);

  // AI 비서에서 오늘 기존 다이어리로 이어붙이기 넘어온 경우 자동 선택 및 임시저장본 복원
  useEffect(() => {
    const targetId = pendingSelectDiaryIdRef.current;
    if (targetId === null || loading) return;
    const matched = diaries.find((item) => item.id === targetId);
    pendingSelectDiaryIdRef.current = null;
    navigate(location.pathname, { replace: true, state: null });
    if (matched) {
      applyEditorState(matched, false);
    } else {
      applyEditorState(null, false);
    }
  }, [diaries, loading, applyEditorState, navigate, location.pathname]);

  useEffect(() => {
    if (!dirty) return;
    try {
      const draft: DiaryDraft = { entryDate, title, content, mood };
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // ignore storage quota errors
    }
  }, [dirty, draftKey, entryDate, title, content, mood]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const clearDraft = (key: string) => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // ignore
    }
  };

  const handleSelectDiary = (item: DiaryItem) => {
    if (selectedId === item.id) return;
    if (dirty && !window.confirm('저장하지 않은 내용이 있습니다. 다른 날짜의 다이어리로 이동할까요?')) {
      return;
    }
    applyEditorState(item, false);
  };

  const handleNewDiary = () => {
    if (dirty && !window.confirm('저장하지 않은 내용이 있습니다. 새 다이어리 작성으로 전환할까요?')) {
      return;
    }
    applyEditorState(null, false);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const payload = {
        entryDate,
        title: title.trim(),
        content,
        mood,
      };
      const saved = selectedId
        ? await adminApi.updateDiary(selectedId, payload)
        : await adminApi.createDiary(payload);

      clearDraft(draftKey);
      setDirty(false);
      setRestoredDraft(false);
      setSelectedDiary(saved);
      setSavedNotice('다이어리를 저장했습니다.');
      const savedMonth = saved.entryDate.slice(0, 7);
      if (savedMonth !== month) {
        setMonth(savedMonth);
      } else {
        await fetchDiaries();
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await adminApi.deleteDiary(deleteTarget.id);
      clearDraft(`bwlab_draft_diary_${deleteTarget.id}`);
      const wasSelected = selectedId === deleteTarget.id;
      setDeleteTarget(null);
      if (wasSelected) {
        // 기존 새 글 임시 저장본이 있다면 덮어쓰지 않고 복원 (#1)
        applyEditorState(null, false);
      }
      await fetchDiaries();
    } catch (err) {
      setDeleteError(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
  };

  return (
    <div className="space-y-6">
      <PageMeta title="개인 다이어리" />

      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#5B8A68]">
            Personal Studio · Private Only
          </p>
          <h1 className="font-display text-2xl font-extrabold text-[#2B2520]">다이어리</h1>
          <p className="mt-0.5 text-xs text-[#7A6E63]">
            관리자 로그인 상태에서만 조회·기록되는 비공개 일상 &amp; 개발 회고 노트입니다.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNewDiary}
          className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#2B2520] px-4 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#5B8A68]"
        >
          <Plus className="h-4 w-4" />
          새 다이어리 쓰기
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Month Picker + Search + Entry List */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-[#E8DFD3] bg-white p-4 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setAppliedSearch('');
                  setSearchInput('');
                  setMonth((prev) => shiftMonth(prev, -1));
                }}
                aria-label="이전 달"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2D6C5] bg-[#FAF8F3] text-[#4A4038] hover:bg-[#EFE7DA]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-display text-base font-extrabold text-[#2B2520]">
                {appliedSearch ? `검색: "${appliedSearch}"` : `${month.replace('-', '년 ')}월`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAppliedSearch('');
                  setSearchInput('');
                  setMonth((prev) => shiftMonth(prev, 1));
                }}
                aria-label="다음 달"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2D6C5] bg-[#FAF8F3] text-[#4A4038] hover:bg-[#EFE7DA]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="mt-3 flex gap-1.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9B8E80]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="전체 기간 키워드 검색..."
                  className="w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/70 py-2 pl-8 pr-3 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
                />
              </div>
              {appliedSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                  }}
                  className="rounded-2xl border border-[#E2D6C5] bg-white px-2.5 text-xs font-semibold text-[#62574D] hover:bg-[#EFE7DA]"
                >
                  초기화
                </button>
              )}
            </form>
          </div>

          <div className="space-y-2.5">
            {loading ? (
              <LoadingView label="다이어리 불러오는 중..." />
            ) : diaries.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#DFD4C4] bg-white/80 px-5 py-10 text-center">
                <BookOpen className="mx-auto h-7 w-7 text-[#C4B7A6]" />
                <p className="mt-2 text-sm font-semibold text-[#62574D]">작성된 다이어리가 없습니다.</p>
                <p className="mt-1 text-xs text-[#8C7E71]">오른쪽 에디터에서 오늘의 기록을 남겨 보세요.</p>
              </div>
            ) : (
              diaries.map((item) => {
                const moodMeta = findMoodMeta(item.mood);
                const isSelected = selectedId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectDiary(item)}
                    className={`w-full rounded-3xl border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-[#7A9E7E] bg-white shadow-[0_12px_28px_-14px_rgba(91,138,104,0.35)] ring-1 ring-[#7A9E7E]/40'
                        : 'border-[#E8DFD3] bg-white/85 hover:border-[#D4C6B4] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#5B8A68]">{item.entryDate}</span>
                      {moodMeta && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${moodMeta.badgeClass}`}
                        >
                          <span>{moodMeta.emoji}</span>
                          <span>{moodMeta.label}</span>
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 line-clamp-1 font-display text-sm font-extrabold text-[#2B2520]">
                      {item.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#7A6E63]">
                      {item.content}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Diary Editor */}
        <section className="lg:col-span-7">
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-3xl border border-[#E8DFD3] bg-white p-5 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)] sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1EAE0] pb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#2B2520]">
                  {selectedId ? '다이어리 수정' : '새 다이어리 작성'}
                </h2>
                <p className="text-[11px] text-[#8C7E71]">
                  날짜당 1편씩 기록되며 Markdown 문법을 지원합니다.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#4A4038] hover:bg-[#EFE7DA]"
                >
                  {previewMode ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {previewMode ? '편집' : '미리보기'}
                </button>
                {selectedDiary && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(selectedDiary);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-3 py-1.5 text-xs font-semibold text-[#B84734] hover:bg-[#F8DDD4]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    삭제
                  </button>
                )}
              </div>
            </div>

            {restoredDraft && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFC78B] bg-[#FBF4E2] px-4 py-2.5 text-xs text-[#6B531B]">
                <span>작성 중이던 임시 저장 내용을 복원했습니다.</span>
                <button
                  type="button"
                  onClick={() => {
                    clearDraft(draftKey);
                    applyEditorState(selectedDiary, true);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#DFC78B] bg-white px-2.5 py-1 font-semibold text-[#6B531B] hover:bg-[#F5E7C4]"
                >
                  <RotateCcw className="h-3 w-3" />
                  임시 저장 지우기
                </button>
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] p-3.5 text-xs text-[#B84734]">
                <p className="font-bold">{error.message}</p>
                {error.errors.length > 0 && (
                  <ul className="mt-1 list-disc pl-4">
                    {error.errors.map((fe, idx) => (
                      <li key={idx}>
                        <span className="font-mono font-semibold">{fe.field}</span>: {fe.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {savedNotice && (
              <div className="rounded-2xl border border-[#C5DBC8] bg-[#EEF4EF] px-4 py-2.5 text-xs font-semibold text-[#3F6B46]">
                {savedNotice}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#4A4038]">날짜 *</label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => {
                    setEntryDate(e.target.value);
                    setDirty(true);
                  }}
                  className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4038]">오늘의 기분</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((opt) => {
                    const active = mood === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setMood(active ? null : opt.value);
                          setDirty(true);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                          active
                            ? `${opt.badgeClass} ring-2 ring-[#2B2520]/15`
                            : 'border-[#E2D6C5] bg-[#FAF8F3] text-[#7A6E63] hover:bg-[#EFE7DA]'
                        }`}
                      >
                        <span>{opt.emoji}</span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A4038]">제목 *</label>
              <input
                type="text"
                required
                maxLength={200}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                placeholder="오늘의 한 줄 요약이나 제목을 적어보세요..."
                className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A4038]">내용 *</label>
              {previewMode ? (
                <div className="mt-1.5 min-h-[280px] rounded-2xl border border-[#E8DFD3] bg-[#FAF8F3]/60 p-4 text-sm">
                  {content.trim() ? (
                    <MarkdownViewer content={content} />
                  ) : (
                    <p className="text-xs text-[#9B8E80]">미리볼 내용이 없습니다.</p>
                  )}
                </div>
              ) : (
                <textarea
                  required
                  rows={12}
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="오늘 있었던 일, 홈랩 작업 기록, 느낀 점 등을 자유롭게 기록하세요 (Markdown 지원)"
                  className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 p-3.5 font-sans text-sm leading-relaxed text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
                />
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-5 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#5B8A68] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? '저장 중...' : selectedId ? '수정 저장' : '다이어리 저장'}
              </button>
            </div>
          </form>
        </section>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="다이어리를 삭제할까요?"
        description={
          deleteTarget
            ? `[${deleteTarget.entryDate}] "${deleteTarget.title}" 기록이 영구 삭제됩니다.`
            : undefined
        }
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
