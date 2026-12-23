import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  FileEdit,
  ListTodo,
  Lock,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type {
  AdminAiCaptureResult,
  AdminAiPostDraftResult,
  AdminAiWeeklyReviewResult,
} from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { getLocalToday } from '../../utils/dateUtils';

type AssistantTab = 'capture' | 'weekly' | 'post';

export function AdminAssistantPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<AssistantTab>('capture');

  // 1) 자연어 일정·TODO 추출
  const [captureText, setCaptureText] = useState('');
  const [captureLoading, setCaptureLoading] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [captureResult, setCaptureResult] = useState<AdminAiCaptureResult | null>(null);
  const [savedScheduleIdx, setSavedScheduleIdx] = useState<Record<number, boolean>>({});
  const [savedTodoIdx, setSavedTodoIdx] = useState<Record<number, boolean>>({});
  const [savingItemKey, setSavingItemKey] = useState<string | null>(null);

  // 2) 주간 회고 초안
  const [reviewDays, setReviewDays] = useState(7);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewResult, setReviewResult] = useState<AdminAiWeeklyReviewResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 3) 트러블슈팅 글 초안
  const [draftTopic, setDraftTopic] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftResult, setDraftResult] = useState<AdminAiPostDraftResult | null>(null);

  const handleCaptureSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!captureText.trim() || captureLoading) return;
    setCaptureLoading(true);
    setCaptureError(null);
    setSavedScheduleIdx({});
    setSavedTodoIdx({});
    try {
      const res = await adminApi.parseAiCapture(captureText.trim());
      setCaptureResult(res);
    } catch (err) {
      setCaptureError(extractApiError(err).message);
    } finally {
      setCaptureLoading(false);
    }
  };

  const handleSaveSchedule = async (idx: number) => {
    const item = captureResult?.schedules[idx];
    if (!item || savedScheduleIdx[idx]) return;
    const key = `sched-${idx}`;
    setSavingItemKey(key);
    setCaptureError(null);
    try {
      await adminApi.createSchedule({
        title: item.title,
        startAt: item.startAt,
        endAt: item.endAt,
        allDay: item.allDay,
        memo: item.memo,
      });
      setSavedScheduleIdx((prev) => ({ ...prev, [idx]: true }));
    } catch (err) {
      setCaptureError(extractApiError(err).message);
    } finally {
      setSavingItemKey(null);
    }
  };

  const handleSaveTodo = async (idx: number) => {
    const item = captureResult?.todos[idx];
    if (!item || savedTodoIdx[idx]) return;
    const key = `todo-${idx}`;
    setSavingItemKey(key);
    setCaptureError(null);
    try {
      await adminApi.createTodo({
        title: item.title,
        dueDate: item.dueDate,
        priority: item.priority,
      });
      setSavedTodoIdx((prev) => ({ ...prev, [idx]: true }));
    } catch (err) {
      setCaptureError(extractApiError(err).message);
    } finally {
      setSavingItemKey(null);
    }
  };

  const handleGenerateWeekly = async () => {
    if (reviewLoading) return;
    setReviewLoading(true);
    setReviewError(null);
    try {
      const res = await adminApi.generateWeeklyReview(reviewDays);
      setReviewResult(res);
    } catch (err) {
      setReviewError(extractApiError(err).message);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleGeneratePostDraft = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftTopic.trim() || !draftNotes.trim() || draftLoading) return;
    setDraftLoading(true);
    setDraftError(null);
    try {
      const res = await adminApi.generatePostDraft({
        topic: draftTopic.trim(),
        notes: draftNotes.trim(),
      });
      setDraftResult(res);
    } catch (err) {
      setDraftError(extractApiError(err).message);
    } finally {
      setDraftLoading(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const suggestDraftSlug = (title: string): string => {
    const ascii = title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (ascii.length >= 3) return ascii.slice(0, 80).replace(/-+$/g, '');
    const stamp = getLocalToday().replace(/-/g, '');
    return `post-${stamp}-${Math.floor(100 + Math.random() * 900)}`;
  };

  const sendReviewToDiary = () => {
    if (!reviewResult) return;
    try {
      if (
        sessionStorage.getItem('bwlab_draft_diary_new') &&
        !window.confirm('이미 작성 중인 새 다이어리 임시 저장본이 있습니다. AI 회고 초안으로 덮어쓸까요?')
      ) {
        return;
      }
      sessionStorage.setItem(
        'bwlab_draft_diary_new',
        JSON.stringify({
          entryDate: getLocalToday(),
          title: `주간 회고 (${reviewResult.fromDate} ~ ${reviewResult.toDate})`,
          content: reviewResult.markdown,
          mood: 'CALM',
        }),
      );
    } catch {
      // ignore storage errors
    }
    navigate('/admin/diary');
  };

  const sendDraftToPostEditor = () => {
    if (!draftResult) return;
    try {
      if (
        sessionStorage.getItem('bwlab_draft_post_new') &&
        !window.confirm('이미 작성 중인 새 게시글 임시 저장본이 있습니다. AI 초안으로 덮어쓸까요?')
      ) {
        return;
      }
      sessionStorage.setItem(
        'bwlab_draft_post_new',
        JSON.stringify({
          title: draftResult.title,
          slug: suggestDraftSlug(draftResult.title),
          summary: draftResult.summary,
          content: draftResult.markdown,
        }),
      );
    } catch {
      // ignore storage errors
    }
    navigate('/admin/posts/new');
  };

  return (
    <div className="space-y-6">
      <PageMeta title="Private AI 비서" />

      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#5B8A68]">
            <Lock className="h-3 w-3" />
            Private Local AI · Admin Only
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
            관리자 AI 비서
          </h1>
          <p className="mt-0.5 text-xs text-[#6E6257]">
            집 서버 로컬 LLM에서만 추론되어 비공개 일정·다이어리·메모가 외부로 나가지 않습니다.
          </p>
        </div>

        <div className="inline-flex rounded-full border border-[#E8DFD3] bg-white p-1 text-xs font-semibold shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('capture')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
              tab === 'capture'
                ? 'bg-[#2B2520] text-[#FAF7F2]'
                : 'text-[#62574D] hover:text-[#2B2520]'
            }`}
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>자연어 일정·TODO</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('weekly')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
              tab === 'weekly'
                ? 'bg-[#2B2520] text-[#FAF7F2]'
                : 'text-[#62574D] hover:text-[#2B2520]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>주간 회고</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('post')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
              tab === 'post'
                ? 'bg-[#2B2520] text-[#FAF7F2]'
                : 'text-[#62574D] hover:text-[#2B2520]'
            }`}
          >
            <FileEdit className="h-3.5 w-3.5" />
            <span>글 초안</span>
          </button>
        </div>
      </div>

      {/* Tab 1: 자연어 일정 · TODO 추출 */}
      {tab === 'capture' && (
        <section className="space-y-4">
          <form onSubmit={handleCaptureSubmit} className="cozy-card space-y-3 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="capture-input" className="text-sm font-bold text-[#2B2520]">
                자연어로 일정과 할 일을 편하게 적어보세요
              </label>
              <span className="font-mono text-[11px] text-[#8C7E71]">
                {captureText.length} / 1000
              </span>
            </div>
            <textarea
              id="capture-input"
              rows={3}
              maxLength={1000}
              value={captureText}
              onChange={(e) => setCaptureText(e.target.value)}
              placeholder="예: 내일 오후 3시 치과 예약, 금요일까지 이력서 1차 수정(긴급), 주말에 홈서버 UFW 규칙 점검하기"
              className="w-full rounded-2xl border border-[#E5DACB] bg-[#FAF8F3] px-4 py-3 text-sm text-[#2B2520] placeholder-[#9B8E80] focus:border-[#5B8A68] focus:bg-white focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#7A6E63]">
                AI가 초안 카드로만 추출하며, 아래 버튼으로 확인 후 저장됩니다.
              </p>
              <button
                type="submit"
                disabled={captureLoading || !captureText.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-5 py-2 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#5B8A68] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{captureLoading ? '로컬 AI가 분석 중...' : '일정·TODO 추출'}</span>
              </button>
            </div>
          </form>

          {captureError && (
            <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] px-4 py-3 text-xs font-semibold text-[#B84734]">
              {captureError}
            </div>
          )}

          {captureResult && (
            <div className="space-y-4">
              {captureResult.note && (
                <div className="rounded-2xl border border-[#CEE0D0] bg-[#EEF4EF]/80 px-4 py-3 text-xs font-medium text-[#3E5D42]">
                  {captureResult.note}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Schedules */}
                <div className="cozy-card rounded-3xl p-5">
                  <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#2B2520]">
                    <CalendarPlus className="h-4 w-4 text-[#5B8A68]" />
                    <span>추출된 일정 ({captureResult.schedules.length}건)</span>
                  </h2>
                  {captureResult.schedules.length === 0 ? (
                    <p className="mt-3 text-xs text-[#8C7E71]">추출된 일정이 없습니다.</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {captureResult.schedules.map((s, idx) => (
                        <li
                          key={`${s.title}-${idx}`}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-[#EFE7DA] bg-[#FAF8F3] p-3.5 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="font-bold text-[#2B2520]">{s.title}</p>
                            <p className="font-mono text-[11px] text-[#6E6257]">
                              {s.startAt.replace('T', ' ').slice(0, 16)} ~{' '}
                              {s.endAt.replace('T', ' ').slice(0, 16)}
                              {s.allDay && ' (종일)'}
                            </p>
                            {s.memo && <p className="text-[11px] text-[#7A6E63]">{s.memo}</p>}
                          </div>
                          <button
                            type="button"
                            disabled={savedScheduleIdx[idx] || savingItemKey === `sched-${idx}`}
                            onClick={() => void handleSaveSchedule(idx)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              savedScheduleIdx[idx]
                                ? 'bg-[#EEF4EF] text-[#4F7253]'
                                : 'bg-[#2B2520] text-[#FAF7F2] hover:bg-[#5B8A68]'
                            } disabled:opacity-60`}
                          >
                            {savedScheduleIdx[idx] ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>등록됨</span>
                              </>
                            ) : (
                              <span>일정 등록</span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Todos */}
                <div className="cozy-card rounded-3xl p-5">
                  <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#2B2520]">
                    <ListTodo className="h-4 w-4 text-[#D45B46]" />
                    <span>추출된 할 일 ({captureResult.todos.length}건)</span>
                  </h2>
                  {captureResult.todos.length === 0 ? (
                    <p className="mt-3 text-xs text-[#8C7E71]">추출된 할 일이 없습니다.</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {captureResult.todos.map((t, idx) => (
                        <li
                          key={`${t.title}-${idx}`}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-[#EFE7DA] bg-[#FAF8F3] p-3.5 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="font-bold text-[#2B2520]">{t.title}</p>
                            <div className="flex items-center gap-2 font-mono text-[11px] text-[#6E6257]">
                              <span>우선순위 {t.priority}</span>
                              {t.dueDate && <span>· 마감 {t.dueDate}</span>}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={savedTodoIdx[idx] || savingItemKey === `todo-${idx}`}
                            onClick={() => void handleSaveTodo(idx)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              savedTodoIdx[idx]
                                ? 'bg-[#EEF4EF] text-[#4F7253]'
                                : 'bg-[#2B2520] text-[#FAF7F2] hover:bg-[#D45B46]'
                            } disabled:opacity-60`}
                          >
                            {savedTodoIdx[idx] ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>등록됨</span>
                              </>
                            ) : (
                              <span>할 일 등록</span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab 2: 주간 회고 초안 */}
      {tab === 'weekly' && (
        <section className="space-y-4">
          <div className="cozy-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="space-y-1">
              <h2 className="font-display text-base font-extrabold text-[#2B2520]">
                비공개 다이어리 · 일정 · TODO 기반 주간 회고 생성
              </h2>
              <p className="text-xs text-[#6E6257]">
                최근 기록만 집계해 로컬 LLM으로 회고 초안을 작성합니다.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={reviewDays}
                onChange={(e) => setReviewDays(Number(e.target.value))}
                className="rounded-full border border-[#E5DACB] bg-[#FAF8F3] px-3.5 py-2 text-xs font-semibold text-[#2B2520]"
              >
                <option value={7}>최근 7일</option>
                <option value={14}>최근 14일</option>
                <option value={30}>최근 30일</option>
              </select>
              <button
                type="button"
                disabled={reviewLoading}
                onClick={() => void handleGenerateWeekly()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-5 py-2 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#5B8A68] disabled:opacity-50"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{reviewLoading ? '회고 생성 중...' : '회고 초안 만들기'}</span>
              </button>
            </div>
          </div>

          {reviewError && (
            <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] px-4 py-3 text-xs font-semibold text-[#B84734]">
              {reviewError}
            </div>
          )}

          {reviewResult && (
            <div className="cozy-card space-y-4 rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1EAE0] pb-3">
                <div className="flex flex-wrap gap-2 font-mono text-[11px] text-[#6E6257]">
                  <span>
                    {reviewResult.fromDate} ~ {reviewResult.toDate}
                  </span>
                  <span>· 다이어리 {reviewResult.diaryCount}</span>
                  <span>· 완료 TODO {reviewResult.completedTodoCount}</span>
                  <span>· 미완료 {reviewResult.openTodoCount}</span>
                  <span>· 일정 {reviewResult.scheduleCount}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('weekly', reviewResult.markdown)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E5DACB] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A4038] hover:border-[#2B2520]"
                  >
                    {copiedKey === 'weekly' ? <Check className="h-3.5 w-3.5 text-[#4F7253]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'weekly' ? '복사됨' : '마크다운 복사'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={sendReviewToDiary}
                    className="inline-flex items-center gap-1 rounded-full bg-[#5B8A68] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#436B4E]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>오늘 다이어리로 열기</span>
                  </button>
                </div>
              </div>
              <pre className="max-h-[480px] overflow-y-auto whitespace-pre-wrap rounded-2xl border border-[#EFE7DA] bg-[#FAF8F3] p-4 font-sans text-sm leading-relaxed text-[#2B2520]">
                {reviewResult.markdown}
              </pre>
            </div>
          )}
        </section>
      )}

      {/* Tab 3: 트러블슈팅 글 초안 */}
      {tab === 'post' && (
        <section className="space-y-4">
          <form onSubmit={handleGeneratePostDraft} className="cozy-card space-y-3 rounded-3xl p-5 sm:p-6">
            <div>
              <label htmlFor="draft-topic" className="block text-xs font-bold text-[#2B2520]">
                글 주제 / 제목 아이디어
              </label>
              <input
                id="draft-topic"
                type="text"
                maxLength={120}
                value={draftTopic}
                onChange={(e) => setDraftTopic(e.target.value)}
                placeholder="예: MariaDB DATETIME(0) + LocalTime.MAX 반올림 버그 해결기"
                className="mt-1.5 w-full rounded-2xl border border-[#E5DACB] bg-[#FAF8F3] px-4 py-2.5 text-sm text-[#2B2520] placeholder-[#9B8E80] focus:border-[#5B8A68] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="draft-notes" className="block text-xs font-bold text-[#2B2520]">
                핵심 메모 (증상 · 원인 · 해결 방법 몇 줄)
              </label>
              <textarea
                id="draft-notes"
                rows={5}
                maxLength={2000}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="- H2 테스트에서는 통과했는데 MariaDB 운영에서 다음 달 1일 종일 일정이 이번 달에 섞임&#10;- 원인: LocalTime.MAX(23:59:59.999999999)가 DATETIME(0)에서 다음 날 00:00:00으로 반올림&#10;- 해결: 반열린 구간(< to.plusDays(1).atStartOfDay())으로 변경 + 통합 테스트 추가"
                className="mt-1.5 w-full rounded-2xl border border-[#E5DACB] bg-[#FAF8F3] px-4 py-3 text-sm text-[#2B2520] placeholder-[#9B8E80] focus:border-[#5B8A68] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={draftLoading || !draftTopic.trim() || !draftNotes.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-5 py-2 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#5B8A68] disabled:opacity-50"
              >
                <FileEdit className="h-3.5 w-3.5" />
                <span>{draftLoading ? '글 초안 생성 중...' : 'IT Lab 초안 만들기'}</span>
              </button>
            </div>
          </form>

          {draftError && (
            <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] px-4 py-3 text-xs font-semibold text-[#B84734]">
              {draftError}
            </div>
          )}

          {draftResult && (
            <div className="cozy-card space-y-4 rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1EAE0] pb-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="font-display text-lg font-extrabold text-[#2B2520]">
                    {draftResult.title}
                  </h3>
                  {draftResult.summary && (
                    <p className="text-xs text-[#6E6257]">{draftResult.summary}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('post', draftResult.markdown)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E5DACB] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A4038] hover:border-[#2B2520]"
                  >
                    {copiedKey === 'post' ? <Check className="h-3.5 w-3.5 text-[#4F7253]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'post' ? '복사됨' : '본문 복사'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={sendDraftToPostEditor}
                    className="inline-flex items-center gap-1 rounded-full bg-[#5B8A68] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#436B4E]"
                  >
                    <FileEdit className="h-3.5 w-3.5" />
                    <span>새 글 에디터로 열기</span>
                  </button>
                </div>
              </div>
              <pre className="max-h-[480px] overflow-y-auto whitespace-pre-wrap rounded-2xl border border-[#EFE7DA] bg-[#FAF8F3] p-4 font-sans text-sm leading-relaxed text-[#2B2520]">
                {draftResult.markdown}
              </pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
