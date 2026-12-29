import { type FormEvent, type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  FileEdit,
  ListTodo,
  Lock,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Wand2,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type {
  AdminAiCaptureResult,
  AdminAiPostDraftResult,
  AdminAiWeeklyReviewResult,
  TodoPriority,
} from '../../types/api';
import { BuddyMessageText } from '../../components/common/BuddyMessageText';
import { PageMeta } from '../../components/common/PageMeta';
import { ADMIN_BUDDY } from '../../content/buddies';
import { useGentleWheelScroll } from '../../hooks/useGentleWheelScroll';
import { copyTextToClipboard } from '../../utils/clipboard';
import { getLocalToday } from '../../utils/dateUtils';

type AssistantTab = 'chat' | 'capture' | 'weekly' | 'post';

interface LouisChatMessage {
  id: string;
  role: 'user' | 'louis';
  text: string;
  pending?: boolean;
  personalContext?: boolean;
  synthetic?: boolean;
}

const LOUIS_CHAT_STORAGE_KEY = 'bwlab:louis-chat:v1';

function createInitialLouisMessages(): LouisChatMessage[] {
  return [
    {
      id: 'louis-welcome',
      role: 'louis',
      text: ADMIN_BUDDY.chatWelcome,
      synthetic: true,
    },
  ];
}

function loadPersistedLouisChat(): { messages: LouisChatMessage[]; includePersonal: boolean } {
  const fallback = { messages: createInitialLouisMessages(), includePersonal: false };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.sessionStorage.getItem(LOUIS_CHAT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as {
      messages?: unknown;
      includePersonal?: unknown;
    };
    const valid = Array.isArray(parsed.messages)
      ? parsed.messages
          .filter(
            (m): m is LouisChatMessage =>
              Boolean(m) &&
              typeof m === 'object' &&
              typeof (m as LouisChatMessage).id === 'string' &&
              ((m as LouisChatMessage).role === 'user' || (m as LouisChatMessage).role === 'louis') &&
              typeof (m as LouisChatMessage).text === 'string' &&
              !(m as LouisChatMessage).pending &&
              (m as LouisChatMessage).text.trim().length > 0,
          )
          .slice(-40)
      : [];
    if (valid.length === 0) return fallback;
    return {
      messages: valid,
      includePersonal: Boolean(parsed.includePersonal),
    };
  } catch {
    return fallback;
  }
}

export function AdminAssistantPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<AssistantTab>('chat');

  // 0) 루이(Louis) 일반 AI 자유 대화 (RAG 외 일반 질문 + 선택적 개인 기록 참고)
  const [initialChat] = useState(() => loadPersistedLouisChat());
  const [chatMessages, setChatMessages] = useState<LouisChatMessage[]>(initialChat.messages);
  const [chatInput, setChatInput] = useState('');
  const [includePersonalContext, setIncludePersonalContext] = useState(initialChat.includePersonal);
  const [chatStreaming, setChatStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoScrollRef = useRef(true);
  const [chatScrollEl, setChatScrollEl] = useState<HTMLDivElement | null>(null);

  const handleChatScrollRef = useCallback((el: HTMLDivElement | null) => {
    chatScrollRef.current = el;
    setChatScrollEl(el);
  }, []);

  const handleChatScroll = useCallback(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    shouldAutoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 56;
  }, []);

  useGentleWheelScroll(chatScrollEl, 0.4, 42);

  // 1) 자연어 일정·TODO 추출
  const [captureText, setCaptureText] = useState('');
  const [captureLoading, setCaptureLoading] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [captureResult, setCaptureResult] = useState<AdminAiCaptureResult | null>(null);
  const [savedScheduleIdx, setSavedScheduleIdx] = useState<Record<number, boolean>>({});
  const [savedTodoIdx, setSavedTodoIdx] = useState<Record<number, boolean>>({});
  const [savingItemKey, setSavingItemKey] = useState<string | null>(null);
  const [batchSaving, setBatchSaving] = useState<'schedules' | 'todos' | null>(null);

  // 2) 주간 회고 초안
  const [reviewDays, setReviewDays] = useState(7);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewResult, setReviewResult] = useState<AdminAiWeeklyReviewResult | null>(null);
  const [openingDiary, setOpeningDiary] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 3) 트러블슈팅 글 초안
  const [draftTopic, setDraftTopic] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftResult, setDraftResult] = useState<AdminAiPostDraftResult | null>(null);

  // 루이(Louis) 살아있는 애니메이션 & 로딩 멘트 순환
  const [louisLoadingStep, setLouisLoadingStep] = useState(0);
  const [louisReactLine, setLouisReactLine] = useState<string | null>(null);
  const [louisExcited, setLouisExcited] = useState(false);
  const [louisClickCount, setLouisClickCount] = useState(0);
  const louisExcitedTimerRef = useRef<number | null>(null);

  const isAnyAiLoading = chatStreaming || captureLoading || reviewLoading || draftLoading;

  useEffect(() => {
    return () => {
      chatAbortRef.current?.abort();
      if (louisExcitedTimerRef.current) window.clearTimeout(louisExcitedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (chatStreaming) return;
    try {
      const completed = chatMessages.filter((m) => !m.pending && m.text.trim().length > 0).slice(-40);
      window.sessionStorage.setItem(
        LOUIS_CHAT_STORAGE_KEY,
        JSON.stringify({ messages: completed, includePersonal: includePersonalContext }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [chatMessages, includePersonalContext, chatStreaming]);

  useEffect(() => {
    if (tab !== 'chat' || !shouldAutoScrollRef.current) return;
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [chatMessages, tab]);

  const sendLouisChat = async (rawText: string, overridePersonal?: boolean) => {
    const text = rawText.trim();
    if (!text || chatStreaming) return;

    const usePersonal = overridePersonal ?? includePersonalContext;
    if (overridePersonal !== undefined && overridePersonal !== includePersonalContext) {
      setIncludePersonalContext(overridePersonal);
    }

    const history = chatMessages
      .filter((m) => !m.synthetic && !m.pending && m.text.trim().length > 0)
      .slice(-8)
      .map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
        // 백엔드 LouisHistoryTurn(@Size max=1500) 이내로 안전하게 제한
        content: m.text.slice(0, m.role === 'user' ? 750 : 1200),
      }));

    const userMsgId = `u-${Date.now()}`;
    const replyMsgId = `l-${Date.now() + 1}`;

    shouldAutoScrollRef.current = true;
    setChatInput('');
    setChatError(null);
    setChatStreaming(true);
    setChatMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text, personalContext: usePersonal },
      { id: replyMsgId, role: 'louis', text: '', pending: true, personalContext: usePersonal },
    ]);

    chatAbortRef.current?.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;

    try {
      const res = await adminApi.streamLouisChat(
        { message: text, history, includePersonalContext: usePersonal },
        {
          signal: controller.signal,
          onDelta: (_delta, accumulated) => {
            if (chatAbortRef.current !== controller || controller.signal.aborted) return;
            setChatMessages((prev) =>
              prev.map((m) => (m.id === replyMsgId ? { ...m, text: accumulated, pending: false } : m)),
            );
          },
        },
      );

      if (chatAbortRef.current !== controller) return;

      if (res.aborted && !res.answer.trim()) {
        // 토큰 수신 전 중지 시 고아 user 버블까지 함께 제거해 다음 턴 history 오염 방지
        setChatMessages((prev) => prev.filter((m) => m.id !== replyMsgId && m.id !== userMsgId));
        setChatInput((prev) => (prev.trim() ? prev : text));
      } else {
        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === replyMsgId
              ? {
                  ...m,
                  text: res.aborted ? `${res.answer}\n\n(응답을 여기서 멈췄어! 이어서 물어볼래? 🐾)` : res.answer,
                  pending: false,
                }
              : m,
          ),
        );
      }
    } catch (err) {
      if (chatAbortRef.current !== controller) return;
      const msg = err instanceof Error ? err.message : '루이 응답 중 문제가 생겼어. 다시 시도해 줘!';
      setChatError(msg);
      // 응답을 하나도 받지 못한 실패 턴은 user 버블도 정리하고 입력창에 질문 복원
      setChatMessages((prev) => {
        const replyMsg = prev.find((m) => m.id === replyMsgId);
        const hasPartial = Boolean(replyMsg && replyMsg.text.trim().length > 0);
        if (hasPartial) {
          return prev.map((m) => (m.id === replyMsgId ? { ...m, pending: false } : m));
        }
        return prev.filter((m) => m.id !== replyMsgId && m.id !== userMsgId);
      });
      setChatInput((prev) => (prev.trim() ? prev : text));
    } finally {
      if (chatAbortRef.current === controller) {
        chatAbortRef.current = null;
        setChatStreaming(false);
      }
    }
  };

  const handleChatFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendLouisChat(chatInput);
  };

  const handleChatKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void sendLouisChat(chatInput);
    }
  };

  const handleStopLouisChat = () => {
    chatAbortRef.current?.abort();
  };

  const handleResetLouisChat = () => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    setChatStreaming(false);
    setChatError(null);
    setChatMessages(createInitialLouisMessages());
    try {
      window.sessionStorage.removeItem(LOUIS_CHAT_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!isAnyAiLoading) {
      setLouisLoadingStep(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLouisLoadingStep((prev) => prev + 1);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [isAnyAiLoading]);

  useEffect(() => {
    setLouisReactLine(null);
  }, [tab]);

  const handlePokeLouis = () => {
    const nextIdx = louisClickCount;
    setLouisClickCount((prev) => prev + 1);
    const line =
      nextIdx % 2 === 0
        ? ADMIN_BUDDY.petLines[(nextIdx / 2) % ADMIN_BUDDY.petLines.length]
        : ADMIN_BUDDY.snackReactions[Math.floor(nextIdx / 2) % ADMIN_BUDDY.snackReactions.length].line;
    setLouisReactLine(line);
    setLouisExcited(false);
    window.requestAnimationFrame(() => setLouisExcited(true));
    if (louisExcitedTimerRef.current) window.clearTimeout(louisExcitedTimerRef.current);
    louisExcitedTimerRef.current = window.setTimeout(() => setLouisExcited(false), 760);
  };

  const handleCaptureSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!captureText.trim() || captureLoading || batchSaving !== null || savingItemKey !== null) return;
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

  const toDatetimeLocalInput = (iso: string): string => {
    if (!iso) return '';
    return iso.replace(' ', 'T').slice(0, 16);
  };

  const fromDatetimeLocalInput = (val: string, fallback: string): string => {
    if (!val) return fallback;
    return val.length === 16 ? `${val}:00` : val;
  };

  const updateScheduleField = (
    idx: number,
    patch: Partial<AdminAiCaptureResult['schedules'][number]>,
  ) => {
    setCaptureResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        schedules: prev.schedules.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
      };
    });
  };

  const updateTodoField = (
    idx: number,
    patch: Partial<AdminAiCaptureResult['todos'][number]>,
  ) => {
    setCaptureResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        todos: prev.todos.map((t, i) => (i === idx ? { ...t, ...patch } : t)),
      };
    });
  };

  const handleSaveSchedule = async (idx: number): Promise<boolean> => {
    const item = captureResult?.schedules[idx];
    if (!item || savedScheduleIdx[idx]) return false;
    if (!item.title.trim()) {
      setCaptureError('일정 제목을 입력해 주세요.');
      return false;
    }
    if (item.endAt < item.startAt) {
      setCaptureError(`「${item.title.trim()}」 종료 시각은 시작 시각 이후여야 합니다.`);
      return false;
    }
    const key = `sched-${idx}`;
    setSavingItemKey(key);
    setCaptureError(null);
    try {
      await adminApi.createSchedule({
        title: item.title.trim(),
        startAt: item.startAt,
        endAt: item.endAt,
        allDay: item.allDay,
        memo: item.memo?.trim() || null,
      });
      setSavedScheduleIdx((prev) => ({ ...prev, [idx]: true }));
      return true;
    } catch (err) {
      setCaptureError(extractApiError(err).message);
      return false;
    } finally {
      setSavingItemKey(null);
    }
  };

  const handleSaveTodo = async (idx: number): Promise<boolean> => {
    const item = captureResult?.todos[idx];
    if (!item || savedTodoIdx[idx]) return false;
    if (!item.title.trim()) {
      setCaptureError('할 일 제목을 입력해 주세요.');
      return false;
    }
    const key = `todo-${idx}`;
    setSavingItemKey(key);
    setCaptureError(null);
    try {
      await adminApi.createTodo({
        title: item.title.trim(),
        dueDate: item.dueDate || null,
        priority: item.priority,
      });
      setSavedTodoIdx((prev) => ({ ...prev, [idx]: true }));
      return true;
    } catch (err) {
      setCaptureError(extractApiError(err).message);
      return false;
    } finally {
      setSavingItemKey(null);
    }
  };

  const handleSaveAllSchedules = async () => {
    if (!captureResult || batchSaving) return;
    setBatchSaving('schedules');
    try {
      for (let i = 0; i < captureResult.schedules.length; i++) {
        if (savedScheduleIdx[i]) continue;
        const ok = await handleSaveSchedule(i);
        if (!ok) break;
      }
    } finally {
      setBatchSaving(null);
    }
  };

  const handleSaveAllTodos = async () => {
    if (!captureResult || batchSaving) return;
    setBatchSaving('todos');
    try {
      for (let i = 0; i < captureResult.todos.length; i++) {
        if (savedTodoIdx[i]) continue;
        const ok = await handleSaveTodo(i);
        if (!ok) break;
      }
    } finally {
      setBatchSaving(null);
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
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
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

  const sendReviewToDiary = async () => {
    if (!reviewResult || openingDiary) return;
    setOpeningDiary(true);
    setReviewError(null);
    const today = getLocalToday();
    try {
      let existingToday: { id: number; entryDate: string; title: string; content: string; mood: string | null } | null = null;
      try {
        const monthDiaries = await adminApi.getDiaries({ month: today.slice(0, 7) });
        existingToday = monthDiaries.find((d) => d.entryDate === today) ?? null;
      } catch {
        // 목록 조회 실패 시 신규 초안 흐름으로 폴백
      }

      if (existingToday) {
        const key = `bwlab_draft_diary_${existingToday.id}`;
        try {
          if (
            sessionStorage.getItem(key) &&
            !window.confirm('오늘 다이어리에 작성 중인 임시 저장본이 있습니다. AI 주간 회고를 덮어쓸까요?')
          ) {
            return;
          }
          const combinedContent = existingToday.content.trim()
            ? `${existingToday.content.trimEnd()}\n\n---\n\n${reviewResult.markdown}`
            : reviewResult.markdown;
          sessionStorage.setItem(
            key,
            JSON.stringify({
              entryDate: existingToday.entryDate,
              title: existingToday.title,
              content: combinedContent,
              mood: existingToday.mood ?? 'CALM',
            }),
          );
        } catch {
          // ignore storage errors
        }
        navigate('/admin/diary', { state: { selectDiaryId: existingToday.id } });
        return;
      }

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
            entryDate: today,
            title: `주간 회고 (${reviewResult.fromDate} ~ ${reviewResult.toDate})`,
            content: reviewResult.markdown,
            mood: 'CALM',
          }),
        );
      } catch {
        // ignore storage errors
      }
      navigate('/admin/diary');
    } finally {
      setOpeningDiary(false);
    }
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
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={handlePokeLouis}
            aria-label="루이 쓰다듬기"
            title="클릭해 봐! 나 심심해~"
            className="group relative shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7D76A8]"
          >
            <img
              src={ADMIN_BUDDY.sprites.avatar}
              alt={ADMIN_BUDDY.displayName}
              draggable={false}
              className={`h-14 w-14 rounded-full border-2 border-[#D6D1EC] bg-[#F1EFF9] shadow-xs transition-transform group-hover:scale-105 ${
                isAnyAiLoading
                  ? 'animate-louis-thinking'
                  : louisExcited
                    ? 'animate-louis-excited'
                    : 'animate-louis-breathe'
              }`}
            />
          </button>
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#564E85]">
              <Lock className="h-3 w-3" />
              Private Local AI · {ADMIN_BUDDY.displayName}
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
              루이의 프라이빗 비서실
            </h1>
            <p className="mt-0.5 text-xs text-[#6E6257]">
              집 서버 로컬 LLM에서만 추론되어 비공개 일정·다이어리·메모가 외부로 나가지 않습니다.
            </p>
          </div>
        </div>

        <div className="inline-flex flex-wrap rounded-full border border-[#E8DFD3] bg-white p-1 text-xs font-semibold shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
              tab === 'chat'
                ? 'bg-[#564E85] text-white'
                : 'text-[#62574D] hover:text-[#2B2520]'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>루이랑 대화</span>
          </button>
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

      {/* Louis Live Companion Strip (shows playful tab greeting or lively bouncing loading state) */}
      <div className="flex items-center gap-3.5 rounded-3xl border border-[#D6D1EC] bg-gradient-to-r from-[#F3F0FB] via-white to-[#FEF9EE] px-4 py-3 shadow-2xs">
        <button
          type="button"
          onClick={handlePokeLouis}
          aria-label="루이 반응 보기"
          className="relative flex h-14 w-14 shrink-0 cursor-pointer items-end justify-center"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-0.5 left-1/2 h-2 w-10 -translate-x-1/2 rounded-full bg-[#564E85]/18 blur-[2px] ${
              isAnyAiLoading || louisExcited ? 'animate-shadow-hop' : 'animate-shadow-breathe'
            }`}
          />
          <img
            src={ADMIN_BUDDY.sprites.main}
            alt={ADMIN_BUDDY.displayName}
            draggable={false}
            className={`relative z-10 h-13 w-auto object-contain drop-shadow-[0_3px_6px_rgba(86,78,133,0.18)] ${
              isAnyAiLoading
                ? 'animate-louis-thinking'
                : louisExcited
                  ? 'animate-louis-excited'
                  : 'animate-louis-breathe'
            }`}
          />
        </button>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#7D76A8] px-2 py-0.5 text-[10px] font-bold text-white">
              {isAnyAiLoading ? '루이가 열심히 작업 중!' : ADMIN_BUDDY.displayName}
            </span>
            {isAnyAiLoading && (
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7D76A8]" style={{ animationDelay: '0ms' }} />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7D76A8]" style={{ animationDelay: '140ms' }} />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7D76A8]" style={{ animationDelay: '280ms' }} />
              </span>
            )}
          </div>
          <p className="text-xs font-medium leading-relaxed text-[#4E466E] sm:text-[13px]">
            “
            {isAnyAiLoading
              ? ADMIN_BUDDY.loadingLines[tab][louisLoadingStep % ADMIN_BUDDY.loadingLines[tab].length]
              : (louisReactLine ?? ADMIN_BUDDY.tabGreetings[tab])}
            ”
          </p>
        </div>
      </div>

      {/* Tab 0: 루이(Louis) 일반 AI 자유 대화 (RAG 외 일반 질문 지원 + 선택적 개인 기록 참고) */}
      {tab === 'chat' && (
        <section className="space-y-3.5">
          <div className="cozy-card overflow-hidden rounded-3xl border border-[#E2DCF3]">
            {/* Chat Header Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAF9] bg-[#F8F6FC] px-4 py-2.5 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#564E85] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <Sparkles className="h-3 w-3" />
                  <span>일반 AI 자유 답변 ON</span>
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D6D1EC] bg-white px-3 py-1 text-[11px] font-semibold text-[#4E466E] transition-colors hover:border-[#7D76A8]">
                  <input
                    type="checkbox"
                    checked={includePersonalContext}
                    onChange={(e) => setIncludePersonalContext(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#C6BEE2] accent-[#564E85]"
                  />
                  <span>내 일정·TODO·다이어리 참고</span>
                </label>
              </div>
              <button
                type="button"
                onClick={handleResetLouisChat}
                className="inline-flex items-center gap-1 rounded-full border border-[#E5DACB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6E6257] transition-colors hover:border-[#2B2520] hover:text-[#2B2520]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>새 대화</span>
              </button>
            </div>

            {/* Messages Area */}
            <div
              ref={handleChatScrollRef}
              onScroll={handleChatScroll}
              className="cozy-scrollbar max-h-[460px] min-h-[280px] space-y-3.5 overflow-y-auto bg-[#FAF8F3]/60 px-4 py-4 sm:px-5"
            >
              {chatMessages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <img
                        src={ADMIN_BUDDY.sprites.avatar}
                        alt={ADMIN_BUDDY.displayName}
                        draggable={false}
                        className={`mt-0.5 h-8 w-8 shrink-0 rounded-full border border-[#D6D1EC] bg-white shadow-2xs ${
                          msg.pending ? 'animate-louis-thinking' : ''
                        }`}
                      />
                    )}
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs sm:max-w-[78%] sm:text-[13.5px] ${
                        isUser
                          ? 'rounded-tr-md bg-[#2B2520] text-[#FAF8F3]'
                          : 'rounded-tl-md border border-[#E2DCF3] bg-white text-[#2B2520]'
                      }`}
                    >
                      {!isUser && (
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display text-[11px] font-extrabold text-[#564E85]">
                              {ADMIN_BUDDY.displayName}
                            </span>
                            {msg.personalContext && (
                              <span className="rounded-full bg-[#F1EFF9] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#564E85]">
                                기록 참고
                              </span>
                            )}
                          </div>
                          {!msg.pending && !msg.synthetic && msg.text.trim().length > 0 && (
                            <button
                              type="button"
                              onClick={() => void copyText(msg.id, msg.text)}
                              aria-label="답변 복사"
                              className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-[#8C7E71] transition-colors hover:bg-[#F4EFE6] hover:text-[#2B2520]"
                            >
                              {copiedKey === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-[#4F7253]" />
                                  <span className="text-[#4F7253]">복사됨</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>복사</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                      {msg.pending ? (
                        <div className="flex items-center gap-2 py-1 text-xs text-[#6E6257]">
                          <span className="inline-flex items-center gap-1" aria-hidden="true">
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7D76A8]" style={{ animationDelay: '0ms' }} />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7D76A8]" style={{ animationDelay: '140ms' }} />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7D76A8]" style={{ animationDelay: '280ms' }} />
                          </span>
                          <span>루이가 열심히 생각하는 중이야... 🐾</span>
                        </div>
                      ) : isUser ? (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      ) : (
                        <BuddyMessageText text={msg.text} className="text-xs leading-relaxed text-[#2B2520] sm:text-[13.5px]" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick starter chips */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[#F1EAE0] bg-white px-4 py-2.5 sm:px-5">
              {ADMIN_BUDDY.chatQuickPrompts.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={chatStreaming}
                  onClick={() => void sendLouisChat(chip.query, chip.personal)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E2DCF3] bg-[#F8F6FC] px-2.5 py-1 text-[11px] font-semibold text-[#4E466E] transition-colors hover:border-[#7D76A8] hover:bg-[#F1EFF9] disabled:opacity-50"
                >
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>

            {chatError && (
              <div className="mx-4 mb-2 rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] px-3.5 py-2 text-xs font-semibold text-[#B84734] sm:mx-5">
                {chatError}
              </div>
            )}

            {/* Chat Input Form */}
            <form
              onSubmit={handleChatFormSubmit}
              className="flex items-end gap-2 border-t border-[#EFE7DA] bg-white p-3 sm:p-4"
            >
              <textarea
                rows={2}
                maxLength={2000}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={handleChatKeyDown}
                placeholder="루이한테 뭐든지 물어봐! 코딩·리눅스·번역·메뉴 추천·일상 수다 전부 OK (Enter 전송 · Shift+Enter 줄바꿈)"
                className="min-h-[44px] max-h-36 flex-1 resize-none rounded-2xl border border-[#E2DCF3] bg-[#FAF8F3] px-3.5 py-2.5 text-sm text-[#2B2520] placeholder-[#9B8E80] outline-none transition-colors focus:border-[#7D76A8] focus:bg-white"
              />
              {chatStreaming ? (
                <button
                  type="button"
                  onClick={handleStopLouisChat}
                  aria-label="응답 중지"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-2xl bg-[#E06D53] px-4 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[#B84734]"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>중지</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  aria-label="루이에게 전송"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-2xl bg-[#564E85] px-4 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[#433C6C] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>보내기</span>
                </button>
              )}
            </form>
          </div>
        </section>
      )}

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
                disabled={captureLoading || batchSaving !== null || savingItemKey !== null || !captureText.trim()}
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
                <div className="flex items-center gap-3 rounded-2xl border border-[#D6D1EC] bg-[#F1EFF9]/80 px-4 py-3 text-xs font-medium text-[#4E466E]">
                  <img
                    src={ADMIN_BUDDY.sprites.avatar}
                    alt={ADMIN_BUDDY.displayName}
                    draggable={false}
                    className="h-8 w-8 shrink-0 rounded-full border border-[#D6D1EC] bg-white"
                  />
                  <span>{captureResult.note}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Schedules */}
                <div className="cozy-card rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#2B2520]">
                      <CalendarPlus className="h-4 w-4 text-[#5B8A68]" />
                      <span>추출된 일정 ({captureResult.schedules.length}건)</span>
                    </h2>
                    <div className="flex items-center gap-2">
                      {Object.values(savedScheduleIdx).some(Boolean) && (
                        <Link
                          to="/admin/schedule"
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#4F7253] hover:underline"
                        >
                          <span>일정 보기</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                      {captureResult.schedules.filter((_, i) => !savedScheduleIdx[i]).length > 1 && (
                        <button
                          type="button"
                          disabled={batchSaving !== null || savingItemKey !== null}
                          onClick={() => void handleSaveAllSchedules()}
                          className="rounded-full border border-[#CEE0D0] bg-[#EEF4EF] px-2.5 py-1 text-[11px] font-semibold text-[#4F7253] transition-colors hover:bg-[#5B8A68] hover:text-white disabled:opacity-50"
                        >
                          {batchSaving === 'schedules' ? '일괄 등록 중...' : '모두 등록'}
                        </button>
                      )}
                    </div>
                  </div>
                  {captureResult.schedules.length === 0 ? (
                    <p className="mt-3 text-xs text-[#8C7E71]">추출된 일정이 없습니다.</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {captureResult.schedules.map((s, idx) => {
                        const saved = Boolean(savedScheduleIdx[idx]);
                        const locked = saved || batchSaving !== null;
                        return (
                          <li
                            key={idx}
                            className="space-y-2 rounded-2xl border border-[#EFE7DA] bg-[#FAF8F3] p-3.5 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <input
                                type="text"
                                maxLength={120}
                                disabled={locked}
                                value={s.title}
                                onChange={(e) => updateScheduleField(idx, { title: e.target.value })}
                                aria-label="일정 제목"
                                className="min-w-0 flex-1 rounded-xl border border-[#E5DACB] bg-white px-2.5 py-1.5 text-xs font-bold text-[#2B2520] outline-none focus:border-[#5B8A68] disabled:bg-transparent disabled:border-transparent disabled:px-0"
                              />
                              <button
                                type="button"
                                disabled={saved || savingItemKey === `sched-${idx}` || batchSaving !== null}
                                onClick={() => void handleSaveSchedule(idx)}
                                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                                  saved
                                    ? 'bg-[#EEF4EF] text-[#4F7253]'
                                    : 'bg-[#2B2520] text-[#FAF7F2] hover:bg-[#5B8A68]'
                                } disabled:opacity-60`}
                              >
                                {saved ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>등록됨</span>
                                  </>
                                ) : (
                                  <span>일정 등록</span>
                                )}
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#6E6257]">
                              <input
                                type="datetime-local"
                                disabled={locked}
                                value={toDatetimeLocalInput(s.startAt)}
                                onChange={(e) => {
                                  const nextStart = fromDatetimeLocalInput(e.target.value, s.startAt);
                                  updateScheduleField(idx, {
                                    startAt: nextStart,
                                    endAt: nextStart > s.endAt ? nextStart : s.endAt,
                                    allDay: s.allDay && nextStart.endsWith('T00:00:00') ? true : false,
                                  });
                                }}
                                aria-label="시작 시각"
                                className="rounded-lg border border-[#E5DACB] bg-white px-2 py-1 text-[11px] text-[#2B2520] outline-none focus:border-[#5B8A68] disabled:bg-transparent disabled:border-transparent disabled:px-0"
                              />
                              <span>~</span>
                              <input
                                type="datetime-local"
                                disabled={locked}
                                value={toDatetimeLocalInput(s.endAt)}
                                onChange={(e) => {
                                  const nextEnd = fromDatetimeLocalInput(e.target.value, s.endAt);
                                  const keepAllDay =
                                    s.allDay &&
                                    (nextEnd.endsWith('T23:59:59') || nextEnd.endsWith('T23:59:00'));
                                  updateScheduleField(idx, {
                                    endAt: keepAllDay ? `${nextEnd.slice(0, 10)}T23:59:59` : nextEnd,
                                    allDay: keepAllDay,
                                  });
                                }}
                                aria-label="종료 시각"
                                className="rounded-lg border border-[#E5DACB] bg-white px-2 py-1 text-[11px] text-[#2B2520] outline-none focus:border-[#5B8A68] disabled:bg-transparent disabled:border-transparent disabled:px-0"
                              />
                              <label className="ml-1 inline-flex items-center gap-1 font-sans text-[11px] font-medium text-[#6E6257]">
                                <input
                                  type="checkbox"
                                  disabled={locked}
                                  checked={s.allDay}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    if (checked) {
                                      const startDay = s.startAt.slice(0, 10);
                                      const endDay = s.endAt.slice(0, 10) >= startDay ? s.endAt.slice(0, 10) : startDay;
                                      updateScheduleField(idx, {
                                        allDay: true,
                                        startAt: `${startDay}T00:00:00`,
                                        endAt: `${endDay}T23:59:59`,
                                      });
                                    } else {
                                      updateScheduleField(idx, { allDay: false });
                                    }
                                  }}
                                  className="rounded border-[#D8CBB9] text-[#5B8A68]"
                                />
                                종일
                              </label>
                            </div>
                            <input
                              type="text"
                              maxLength={500}
                              disabled={locked}
                              value={s.memo ?? ''}
                              onChange={(e) => updateScheduleField(idx, { memo: e.target.value || null })}
                              placeholder="메모 (선택)"
                              aria-label="일정 메모"
                              className="w-full rounded-lg border border-[#ECE4D8] bg-white/80 px-2.5 py-1 text-[11px] text-[#6E6257] placeholder-[#A89B8E] outline-none focus:border-[#5B8A68] disabled:bg-transparent disabled:border-transparent disabled:px-0"
                            />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Todos */}
                <div className="cozy-card rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#2B2520]">
                      <ListTodo className="h-4 w-4 text-[#D45B46]" />
                      <span>추출된 할 일 ({captureResult.todos.length}건)</span>
                    </h2>
                    <div className="flex items-center gap-2">
                      {Object.values(savedTodoIdx).some(Boolean) && (
                        <Link
                          to="/admin/todos"
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#B84734] hover:underline"
                        >
                          <span>할 일 보기</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                      {captureResult.todos.filter((_, i) => !savedTodoIdx[i]).length > 1 && (
                        <button
                          type="button"
                          disabled={batchSaving !== null || savingItemKey !== null}
                          onClick={() => void handleSaveAllTodos()}
                          className="rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-2.5 py-1 text-[11px] font-semibold text-[#B84734] transition-colors hover:bg-[#D45B46] hover:text-white disabled:opacity-50"
                        >
                          {batchSaving === 'todos' ? '일괄 등록 중...' : '모두 등록'}
                        </button>
                      )}
                    </div>
                  </div>
                  {captureResult.todos.length === 0 ? (
                    <p className="mt-3 text-xs text-[#8C7E71]">추출된 할 일이 없습니다.</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {captureResult.todos.map((t, idx) => {
                        const saved = Boolean(savedTodoIdx[idx]);
                        const locked = saved || batchSaving !== null;
                        return (
                          <li
                            key={idx}
                            className="space-y-2 rounded-2xl border border-[#EFE7DA] bg-[#FAF8F3] p-3.5 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <input
                                type="text"
                                maxLength={150}
                                disabled={locked}
                                value={t.title}
                                onChange={(e) => updateTodoField(idx, { title: e.target.value })}
                                aria-label="할 일 제목"
                                className="min-w-0 flex-1 rounded-xl border border-[#E5DACB] bg-white px-2.5 py-1.5 text-xs font-bold text-[#2B2520] outline-none focus:border-[#D45B46] disabled:bg-transparent disabled:border-transparent disabled:px-0"
                              />
                              <button
                                type="button"
                                disabled={saved || savingItemKey === `todo-${idx}` || batchSaving !== null}
                                onClick={() => void handleSaveTodo(idx)}
                                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                                  saved
                                    ? 'bg-[#EEF4EF] text-[#4F7253]'
                                    : 'bg-[#2B2520] text-[#FAF7F2] hover:bg-[#D45B46]'
                                } disabled:opacity-60`}
                              >
                                {saved ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>등록됨</span>
                                  </>
                                ) : (
                                  <span>할 일 등록</span>
                                )}
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#6E6257]">
                              <select
                                disabled={locked}
                                value={t.priority}
                                onChange={(e) =>
                                  updateTodoField(idx, { priority: e.target.value as TodoPriority })
                                }
                                aria-label="우선순위"
                                className="rounded-lg border border-[#E5DACB] bg-white px-2 py-1 text-[11px] font-semibold text-[#2B2520] outline-none focus:border-[#D45B46] disabled:bg-transparent disabled:border-transparent"
                              >
                                <option value="HIGH">HIGH (긴급)</option>
                                <option value="MEDIUM">MEDIUM (보통)</option>
                                <option value="LOW">LOW (여유)</option>
                              </select>
                              <input
                                type="date"
                                disabled={locked}
                                value={t.dueDate ?? ''}
                                onChange={(e) =>
                                  updateTodoField(idx, { dueDate: e.target.value || null })
                                }
                                aria-label="마감일"
                                className="rounded-lg border border-[#E5DACB] bg-white px-2 py-1 text-[11px] text-[#2B2520] outline-none focus:border-[#D45B46] disabled:bg-transparent disabled:border-transparent"
                              />
                            </div>
                          </li>
                        );
                      })}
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
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#D6D1EC] bg-[#F1EFF9]/70 px-3.5 py-2 text-xs font-medium text-[#4E466E]">
                <img
                  src={ADMIN_BUDDY.sprites.avatar}
                  alt={ADMIN_BUDDY.displayName}
                  draggable={false}
                  className="h-7 w-7 shrink-0 rounded-full border border-[#D6D1EC] bg-white"
                />
                <span>{ADMIN_BUDDY.doneLines.weekly}</span>
              </div>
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
                    disabled={openingDiary}
                    onClick={() => void sendReviewToDiary()}
                    className="inline-flex items-center gap-1 rounded-full bg-[#5B8A68] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#436B4E] disabled:opacity-60"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{openingDiary ? '다이어리 확인 중...' : '오늘 다이어리로 열기'}</span>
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
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#D6D1EC] bg-[#F1EFF9]/70 px-3.5 py-2 text-xs font-medium text-[#4E466E]">
                <img
                  src={ADMIN_BUDDY.sprites.avatar}
                  alt={ADMIN_BUDDY.displayName}
                  draggable={false}
                  className="h-7 w-7 shrink-0 rounded-full border border-[#D6D1EC] bg-white"
                />
                <span>{ADMIN_BUDDY.doneLines.post}</span>
              </div>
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
