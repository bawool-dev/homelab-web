import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Copy,
  FileText,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  AUTO_QUICK_QUESTIONS,
  BUDDIES,
  BUDDY_LIST,
  OPEN_BUDDY_CHAT_EVENT,
  type BuddyChatContext,
  type BuddyId,
  type OpenBuddyChatDetail,
} from '../../content/buddies';
import {
  getAiEnabledStatus,
  routeBuddy,
  streamBuddyAgent,
  submitBuddyFeedback,
  type BuddyCitation,
  type BuddyHistoryTurn,
  type BuddyLinkSuggestion,
} from '../../services/buddyRouter';
import { copyTextToClipboard } from '../../utils/clipboard';
import { useGentleWheelScroll } from '../../hooks/useGentleWheelScroll';
import { BuddyMessageText } from './BuddyMessageText';
import { TinyBugTrioIcon } from './TinyBugTrioIcon';

interface ChatMessage {
  id: string;
  role: 'user' | 'buddy';
  buddyId: BuddyId;
  leadLine?: string;
  text: string;
  links?: BuddyLinkSuggestion[];
  citations?: BuddyCitation[];
  model?: string;
  source?: 'mock-router' | 'rag-api';
  queryLogId?: number;
  feedbackToken?: string;
  feedback?: 'UP' | 'DOWN';
  feedbackPending?: boolean;
  pending?: boolean;
  synthetic?: boolean;
}

const CONTEXT_QUICK_PROMPTS: Record<'POST' | 'PROJECT', string[]> = {
  POST: [
    '핵심만 3줄로 요약해 줘',
    '여기서 왜 이 해결 방식을 골랐나요?',
    '재발 방지 안전장치가 뭐야?',
  ],
  PROJECT: [
    '핵심 아키텍처를 3줄로 요약해 줘',
    '왜 이 기술 스택을 선택했나요?',
    '가장 까다로웠던 과제는 뭐야?',
  ],
};

const DRAWER_STORAGE_KEY = 'bwlab:buddy-drawer:v1';

interface PersistedDrawerState {
  activeBuddy: BuddyId;
  pinnedBuddy: BuddyId | null;
  messages: ChatMessage[];
}

function createWelcomeMessages(): ChatMessage[] {
  return [
    {
      id: 'welcome-buggy',
      role: 'buddy',
      buddyId: 'buggy',
      text: BUDDIES.buggy.ragGreeting,
      synthetic: true,
    },
  ];
}

function loadDrawerSession(): PersistedDrawerState {
  const fallback: PersistedDrawerState = {
    activeBuddy: 'buggy',
    pinnedBuddy: null,
    messages: createWelcomeMessages(),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.sessionStorage.getItem(DRAWER_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedDrawerState>;
    const validBuddy = (id: unknown): id is BuddyId =>
      id === 'buggy' || id === 'lumo' || id === 'pip';
    const isSafeRoute = (to: unknown): to is string =>
      typeof to === 'string' && to.startsWith('/') && !to.startsWith('//');
    const sanitizeLinks = (rawLinks: unknown): BuddyLinkSuggestion[] | undefined => {
      if (!Array.isArray(rawLinks)) return undefined;
      const safe = rawLinks
        .filter(
          (item): item is BuddyLinkSuggestion =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as BuddyLinkSuggestion).label === 'string' &&
            (item as BuddyLinkSuggestion).label.trim().length > 0 &&
            isSafeRoute((item as BuddyLinkSuggestion).to),
        )
        .map((item) => ({
          label: item.label,
          to: item.to,
          meta: typeof item.meta === 'string' ? item.meta : undefined,
        }));
      return safe.length > 0 ? safe : undefined;
    };
    const sanitizeCitations = (rawCitations: unknown): BuddyCitation[] | undefined => {
      if (!Array.isArray(rawCitations)) return undefined;
      const safe = rawCitations
        .filter(
          (item): item is BuddyCitation =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as BuddyCitation).title === 'string' &&
            (item as BuddyCitation).title.trim().length > 0 &&
            typeof (item as BuddyCitation).section === 'string' &&
            isSafeRoute((item as BuddyCitation).to) &&
            typeof (item as BuddyCitation).type === 'string' &&
            (item as BuddyCitation).type.trim().length > 0,
        )
        .map((item) => ({
          title: item.title,
          section: item.section,
          to: item.to,
          type: item.type,
        }));
      return safe.length > 0 ? safe : undefined;
    };
    const validMessages = Array.isArray(parsed.messages)
      ? parsed.messages
          .filter(
            (m): m is ChatMessage =>
              Boolean(m) &&
              typeof m.id === 'string' &&
              (m.role === 'user' || m.role === 'buddy') &&
              validBuddy(m.buddyId) &&
              typeof m.text === 'string' &&
              !m.pending,
          )
          .map((m) => ({
            ...m,
            links: sanitizeLinks(m.links),
            citations: sanitizeCitations(m.citations),
            feedbackPending: false,
          }))
      : [];
    if (validMessages.length === 0) return fallback;
    return {
      activeBuddy: validBuddy(parsed.activeBuddy) ? parsed.activeBuddy : 'buggy',
      pinnedBuddy: validBuddy(parsed.pinnedBuddy) ? parsed.pinnedBuddy : null,
      messages: validMessages.slice(-40),
    };
  } catch {
    return fallback;
  }
}

export function BuddyChatDrawer() {
  const location = useLocation();
  const [initialSession] = useState<PersistedDrawerState>(() => loadDrawerSession());
  const [open, setOpen] = useState(false);
  const [activeBuddy, setActiveBuddy] = useState<BuddyId>(initialSession.activeBuddy);
  const [pinnedBuddy, setPinnedBuddy] = useState<BuddyId | null>(initialSession.pinnedBuddy);
  const [docContext, setDocContext] = useState<BuddyChatContext | null>(null);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [thinkingStep, setThinkingStep] = useState(0);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(initialSession.messages);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const setThreadScrollEl = useCallback((el: HTMLDivElement | null) => {
    scrollRef.current = el;
    setScrollEl(el);
  }, []);
  const userScrolledUpRef = useRef(false);
  const lastScrollTopRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const docContextRef = useRef<BuddyChatContext | null>(null);
  const pinnedBuddyRef = useRef<BuddyId | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const abortControllerRef = useRef<AbortController | null>(null);
  const buddy = BUDDIES[activeBuddy];

  useGentleWheelScroll(scrollEl, 0.42, 44);

  useEffect(() => {
    docContextRef.current = docContext;
  }, [docContext]);

  useEffect(() => {
    pinnedBuddyRef.current = pinnedBuddy;
  }, [pinnedBuddy]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // 완료된 대화 이력을 sessionStorage에 유지 (새로고침 · 모바일 백그라운드 탭 복귀 · /admin 왕복 시 대화 보존)
  useEffect(() => {
    if (thinking || typeof window === 'undefined') return;
    try {
      const completed = messages
        .filter((m) => !m.pending)
        .slice(-40)
        .map(({ feedbackPending: _ignored, ...rest }) => rest);
      const hasRealConversation = completed.some((m) => !m.synthetic);
      if (!hasRealConversation) {
        window.sessionStorage.removeItem(DRAWER_STORAGE_KEY);
        return;
      }
      const payload: PersistedDrawerState = {
        activeBuddy,
        pinnedBuddy,
        messages: completed,
      };
      window.sessionStorage.setItem(DRAWER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // sessionStorage unavailable
    }
  }, [messages, activeBuddy, pinnedBuddy, thinking]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    void getAiEnabledStatus().then(setAiEnabled);
  }, []);

  // #4 다른 페이지/글로 이동하면 이전 글의 컨텍스트를 즉시 비워 오답 방지
  useEffect(() => {
    const current = docContextRef.current;
    if (!current) return;
    const expectedPath = current.type === 'POST' ? `/lab/${current.slug}` : `/projects/${current.slug}`;
    if (location.pathname !== expectedPath) {
      docContextRef.current = null;
      setDocContext(null);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!thinking) {
      setThinkingStep(0);
      return;
    }
    const timer = window.setInterval(() => {
      setThinkingStep((prev) => (prev + 1) % 3);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [thinking]);

  const handleSend = async (
    rawText: string,
    overrideBuddy?: BuddyId,
    overrideContext?: BuddyChatContext | null,
    interruptCurrent = false,
  ) => {
    const text = rawText.trim();
    if (!text || (!interruptCurrent && thinking)) return;

    const effectiveForcedBuddy = overrideBuddy ?? pinnedBuddyRef.current ?? undefined;
    // 직전 실제 답변 버디(합성 인사말 제외) — 주어 없는 짧은 꼬리 질문 시 자연스럽게 이어받기 위한 힌트
    const lastRealBuddyMsg = [...messagesRef.current]
      .reverse()
      .find((m) => m.role === 'buddy' && !m.synthetic && !m.pending && m.text.trim().length > 0);
    const lastRealBuddyId = lastRealBuddyMsg?.buddyId;
    const predictedRoute = routeBuddy(text);
    const targetBuddy =
      effectiveForcedBuddy ??
      (predictedRoute.confidence === 'default' && lastRealBuddyId
        ? lastRealBuddyId
        : predictedRoute.buddyId);
    const effectiveContext =
      overrideContext !== undefined ? overrideContext : docContextRef.current;
    // UI 안내/인사말(synthetic)과 대기 중 버블은 대화 이력에서 제외해 이전 버디 페르소나 고착을 방지
    const recentHistory: BuddyHistoryTurn[] = messagesRef.current
      .filter((m) => !m.synthetic && !m.pending && m.text.trim().length > 0)
      .slice(-4)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.text.slice(0, 750),
      }));

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const now = Date.now();
    const userMsgId = `u-${now}`;
    const botMsgId = `b-${now}`;
    userScrolledUpRef.current = false;
    setShowScrollToBottom(false);
    if (!effectiveForcedBuddy) {
      setActiveBuddy(targetBuddy);
    }
    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        buddyId: targetBuddy,
        text,
      },
      {
        id: botMsgId,
        role: 'buddy',
        buddyId: targetBuddy,
        text: '',
        pending: true,
      },
    ]);
    setInput('');
    setThinking(true);

    try {
      const reply = await streamBuddyAgent(text, {
        forcedBuddyId: effectiveForcedBuddy,
        lastBuddyId: lastRealBuddyId,
        history: recentHistory,
        context: effectiveContext,
        signal: controller.signal,
        callbacks: {
          onMeta: (meta) => {
            if (controller.signal.aborted) return;
            setActiveBuddy(meta.buddyId);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === userMsgId
                  ? { ...m, buddyId: meta.buddyId }
                  : m.id === botMsgId
                    ? {
                        ...m,
                        buddyId: meta.buddyId,
                        leadLine: meta.leadLine,
                        links: meta.links,
                        citations: meta.citations,
                        model: meta.model,
                        source: meta.source,
                      }
                    : m,
              ),
            );
          },
          onDelta: (_delta, accumulated) => {
            if (controller.signal.aborted) return;
            setMessages((prev) =>
              prev.map((m) => (m.id === botMsgId ? { ...m, text: accumulated, pending: false } : m)),
            );
          },
        },
      });

      if (abortControllerRef.current !== controller) return;

      if (reply.aborted) {
        const hasPartial = reply.answer.trim().length > 0;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  text: hasPartial ? reply.answer.trim() : '(응답을 중지했어요.)',
                  pending: false,
                  synthetic: hasPartial ? m.synthetic : true,
                }
              : m,
          ),
        );
        return;
      }

      setActiveBuddy(reply.buddyId);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === userMsgId
            ? { ...m, buddyId: reply.buddyId }
            : m.id === botMsgId
              ? {
                  ...m,
                  buddyId: reply.buddyId,
                  leadLine: reply.leadLine,
                  text: reply.answer,
                  links: reply.links,
                  citations: reply.citations,
                  model: reply.model,
                  source: reply.source,
                  queryLogId: reply.queryLogId,
                  feedbackToken: reply.feedbackToken,
                  pending: false,
                }
              : m,
        ),
      );
    } catch {
      if (abortControllerRef.current !== controller) return;
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== botMsgId) return m;
          const hasPartial = m.text.trim().length > 0;
          return {
            ...m,
            text: hasPartial
              ? `${m.text}\n\n(응답 처리 중 오류가 발생했어요.)`
              : '응답을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.',
            pending: false,
            synthetic: hasPartial ? m.synthetic : true,
          };
        }),
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setThinking(false);
      }
    }
  };

  const stopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const resetConversation = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setThinking(false);
    setInput('');
    setCopiedMsgId(null);
    userScrolledUpRef.current = false;
    setShowScrollToBottom(false);
    setPinnedBuddy(null);
    pinnedBuddyRef.current = null;
    setDocContext(null);
    docContextRef.current = null;
    setActiveBuddy('buggy');
    try {
      window.sessionStorage.removeItem(DRAWER_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setMessages([
      {
        id: `welcome-buggy-${Date.now()}`,
        role: 'buddy',
        buddyId: 'buggy',
        text: BUDDIES.buggy.ragGreeting,
        synthetic: true,
      },
    ]);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleCopyMessage = async (msgId: string, text: string) => {
    if (!text.trim()) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedMsgId(msgId);
      window.setTimeout(() => setCopiedMsgId((prev) => (prev === msgId ? null : prev)), 1800);
    }
  };

  const handleFeedback = async (msgId: string, feedback: 'UP' | 'DOWN') => {
    const target = messages.find((m) => m.id === msgId);
    if (!target || !target.queryLogId || !target.feedbackToken || target.feedbackPending) {
      return;
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, feedbackPending: true } : m)),
    );
    const ok = await submitBuddyFeedback(target.queryLogId, target.feedbackToken, feedback);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              feedbackPending: false,
              feedback: ok ? feedback : m.feedback,
            }
          : m,
      ),
    );
  };

  useEffect(() => {
    const onOpenEvent = (event: Event) => {
      const detail = (event as CustomEvent<OpenBuddyChatDetail>).detail ?? {};
      const incomingTurns = detail.handoffTurns?.length
        ? detail.handoffTurns
        : detail.handoff
          ? [detail.handoff]
          : [];
      const lastIncoming = incomingTurns.length > 0 ? incomingTurns[incomingTurns.length - 1] : null;
      const nextBuddy = lastIncoming?.reply.buddyId ?? detail.buddyId ?? activeBuddy;
      // 기본은 '자동' 모드(주제가 바뀌면 담당 버디 자동 전환). 명시적으로 pinBuddy: true를 넘기거나 드로어 탭을 직접 클릭한 경우에만 고정
      const nextPinned = detail.pinBuddy === true ? nextBuddy : null;
      const nextContext = detail.context ?? null;

      setActiveBuddy(nextBuddy);
      setPinnedBuddy(nextPinned);
      pinnedBuddyRef.current = nextPinned;
      setDocContext(nextContext);
      docContextRef.current = nextContext;
      setOpen(true);

      if (incomingTurns.length > 0) {
        setMessages((prev) => {
          const existingPairs = new Set<string>();
          for (let i = 0; i < prev.length - 1; i++) {
            const u = prev[i];
            const b = prev[i + 1];
            if (u.role === 'user' && b.role === 'buddy') {
              existingPairs.add(`${u.text}\u0000${b.text}`);
            }
          }
          const now = Date.now();
          const appended: ChatMessage[] = [];
          incomingTurns.forEach(({ question, reply }, idx) => {
            const pairKey = `${question}\u0000${reply.answer}`;
            if (question && existingPairs.has(pairKey)) {
              return;
            }
            if (question) {
              existingPairs.add(pairKey);
              appended.push({
                id: `handoff-u-${now}-${idx}`,
                role: 'user',
                buddyId: reply.buddyId,
                text: question,
              });
            }
            appended.push({
              id: `handoff-b-${now}-${idx}`,
              role: 'buddy',
              buddyId: reply.buddyId,
              leadLine: reply.leadLine,
              text: reply.answer,
              links: reply.links,
              citations: reply.citations,
              model: reply.model,
              source: reply.source,
              queryLogId: reply.queryLogId,
              feedbackToken: reply.feedbackToken,
              feedback: reply.feedback,
            });
          });
          return appended.length > 0 ? [...prev, ...appended] : prev;
        });
        window.setTimeout(() => inputRef.current?.focus(), 180);
      } else if (detail.initialPrompt) {
        const forcedOnInitial = detail.pinBuddy === true ? detail.buddyId : undefined;
        void handleSend(detail.initialPrompt, forcedOnInitial, nextContext, true);
      } else if (nextContext) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ctx-${nextContext.slug}-${Date.now()}`,
            role: 'buddy',
            buddyId: nextBuddy,
            text: `「${nextContext.title}」 내용을 펼쳐 두고 기다리고 있어요! 궁금한 부분을 바로 물어보세요.`,
            synthetic: true,
          },
        ]);
      } else {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === 'buddy' && last.buddyId === nextBuddy) return prev;
          return [
            ...prev,
            {
              id: `greet-${nextBuddy}-${Date.now()}`,
              role: 'buddy',
              buddyId: nextBuddy,
              text: BUDDIES[nextBuddy].ragGreeting,
              synthetic: true,
            },
          ];
        });
      }
    };

    window.addEventListener(OPEN_BUDDY_CHAT_EVENT, onOpenEvent);
    return () => window.removeEventListener(OPEN_BUDDY_CHAT_EVENT, onOpenEvent);
  }, [activeBuddy, thinking]);

  useEffect(() => {
    if (!open) return;
    userScrolledUpRef.current = false;
    setShowScrollToBottom(false);
    const frame = window.requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      el.scrollTop = el.scrollHeight;
      lastScrollTopRef.current = el.scrollTop;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (!userScrolledUpRef.current) {
      el.scrollTop = el.scrollHeight;
      lastScrollTopRef.current = el.scrollTop;
    } else {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      setShowScrollToBottom(distanceFromBottom > 24);
    }
  }, [messages, thinking]);

  const handleThreadScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = el.scrollTop < lastScrollTopRef.current - 2;
    lastScrollTopRef.current = el.scrollTop;

    if (scrolledUp) {
      userScrolledUpRef.current = true;
      setShowScrollToBottom(distanceFromBottom > 16);
      return;
    }
    if (distanceFromBottom <= 8) {
      userScrolledUpRef.current = false;
      setShowScrollToBottom(false);
    } else if (userScrolledUpRef.current) {
      setShowScrollToBottom(true);
    }
  };

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    userScrolledUpRef.current = false;
    setShowScrollToBottom(false);
    el.scrollTop = el.scrollHeight;
    lastScrollTopRef.current = el.scrollTop;
  };

  const switchBuddy = (nextId: BuddyId | null) => {
    setPinnedBuddy(nextId);
    pinnedBuddyRef.current = nextId;
    if (!nextId) return;
    setActiveBuddy(nextId);
    setMessages((prev) => [
      ...prev,
      {
        id: `switch-${nextId}-${Date.now()}`,
        role: 'buddy',
        buddyId: nextId,
        text: BUDDIES[nextId].ragGreeting,
        synthetic: true,
      },
    ]);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend(input);
  };

  return (
    <>
      {/* Floating Cozy Buddy Launcher Button — Compact circular FAB on mobile, full pill on desktop! */}
      {!open && (
        <div className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="AI Buddies 도우미 열기"
            className="group flex h-13 w-13 items-center justify-center rounded-full border border-[#E2D6C5] bg-white/96 shadow-[0_12px_32px_-10px_rgba(64,48,34,0.32)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7A9E7E] outline-none focus-visible:ring-2 focus-visible:ring-[#7A9E7E] sm:h-auto sm:w-auto sm:gap-2.5 sm:py-2 sm:pl-2 sm:pr-4"
          >
            <span className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DFD3] bg-[#FAF8F3]">
              <TinyBugTrioIcon className="h-8 w-8" />
              <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#F4C553] text-white shadow-2xs sm:hidden">
                <Sparkles className="h-2.5 w-2.5 text-[#2B2520]" />
              </span>
            </span>
            <span className="hidden flex-col text-left leading-tight sm:flex">
              <span className="flex items-center gap-1 text-xs font-bold text-[#2B2520]">
                <span>AI Buddies 안내</span>
                <Sparkles className="h-3 w-3 text-[#F4C553]" />
              </span>
              <span className="text-[10.5px] font-medium text-[#7A6E63]">
                글·프로젝트·아이디어 물어보기
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Chat Drawer Panel — Comfortable bottom-sheet proportions on mobile */}
      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            aria-label="AI Buddies 도우미"
            className="fixed inset-x-3 bottom-3 z-50 flex h-[min(560px,82dvh)] flex-col overflow-hidden rounded-3xl border border-[#E2D6C5] bg-[#FAF8F3] shadow-[0_24px_60px_-15px_rgba(43,37,32,0.3)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(575px,80vh)] sm:w-[400px]"
          >
            {/* Header + Buddy Selector */}
            <div className="border-b border-[#E8DFD3] bg-white px-4 pb-3 pt-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={thinking ? buddy.sprites.active : buddy.sprites.avatar}
                    alt={buddy.name}
                    className="h-10 w-10 rounded-full bg-[#F4EFE6] object-contain p-0.5"
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-sm font-bold text-[#2B2520]">
                        {buddy.name}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: buddy.softBg, color: buddy.colorDeep }}
                      >
                        {buddy.titleKo}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8C7E71]">
                      {pinnedBuddy
                        ? `${BUDDIES[pinnedBuddy].name} 고정 대화 중`
                        : '질문하면 딱 맞는 친구가 자동 응답해요'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={resetConversation}
                    aria-label="새 대화 시작"
                    title="새 대화 시작"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#6E6257] transition-colors hover:bg-[#F4EFE6] hover:text-[#2B2520]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="대화창 닫기"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#6E6257] transition-colors hover:bg-[#F4EFE6] hover:text-[#2B2520]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Switch between Auto or pinned buggy / lumo / pip */}
              <div className="mt-3 grid grid-cols-4 gap-1 rounded-2xl bg-[#F4EFE6] p-1">
                <button
                  type="button"
                  onClick={() => switchBuddy(null)}
                  className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[11.5px] font-semibold transition-all ${
                    pinnedBuddy === null
                      ? 'bg-white text-[#2B2520] shadow-xs'
                      : 'text-[#6E6257] hover:text-[#2B2520]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#D89A1E]" />
                  <span>자동</span>
                </button>
                {BUDDY_LIST.map((b) => {
                  const selected = pinnedBuddy === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => switchBuddy(b.id)}
                      className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[11.5px] font-semibold transition-all ${
                        selected
                          ? 'bg-white text-[#2B2520] shadow-xs'
                          : 'text-[#6E6257] hover:text-[#2B2520]'
                      }`}
                    >
                      <img src={b.sprites.avatar} alt="" className="h-4.5 w-4.5 rounded-full" />
                      <span>{b.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Document Context Pill (#6) */}
              {docContext && (
                <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#CEE0D0] bg-[#EEF4EF]/85 px-2.5 py-1.5 text-[11px] text-[#3E5D42]">
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[#4F7253]" />
                    <span className="truncate">
                      참고 {docContext.type === 'POST' ? '글' : '프로젝트'}: {docContext.title}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDocContext(null)}
                    aria-label="참고 문서 해제"
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#4F7253] transition-colors hover:bg-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Message Thread */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div
                ref={setThreadScrollEl}
                onScroll={handleThreadScroll}
                onWheel={(e) => {
                  const el = scrollRef.current;
                  if (e.deltaY < 0 && el && el.scrollHeight > el.clientHeight + 8) {
                    userScrolledUpRef.current = true;
                  }
                }}
                onTouchMove={() => {
                  const el = scrollRef.current;
                  if (!el) return;
                  const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
                  if (distanceFromBottom > 12) {
                    userScrolledUpRef.current = true;
                  }
                }}
                className="cozy-scrollbar flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 [overflow-anchor:none]"
              >
              {messages.map((msg, msgIdx) => {
                const msgBuddy = BUDDIES[msg.buddyId];
                const isStreamingBubble = thinking && msgIdx === messages.length - 1;
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div
                        className="max-w-[82%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-xs sm:text-[13px]"
                        style={{ backgroundColor: msgBuddy.color }}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-2">
                    <img
                      src={msg.pending ? msgBuddy.sprites.active : msgBuddy.sprites.avatar}
                      alt={msgBuddy.name}
                      className={`mt-0.5 h-7 w-7 shrink-0 rounded-full ${msg.pending ? 'animate-bounce' : ''}`}
                    />
                    <div className="max-w-[84%] flex-1 space-y-2">
                      <div className="rounded-2xl rounded-tl-md border border-[#E8DFD3] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#2B2520] shadow-xs sm:text-[13px]">
                        {msg.pending && !msg.text ? (
                          <div className="space-y-2 py-0.5">
                            <p
                              className="flex items-center gap-1.5 font-display text-xs font-bold"
                              style={{ color: msgBuddy.colorDeep }}
                            >
                              <span>
                                {msgBuddy.thinkingLines[thinkingStep % msgBuddy.thinkingLines.length]}
                              </span>
                            </p>
                            <div className="space-y-1.5" aria-label="답변 생성 중">
                              <div className="h-2 w-[90%] animate-pulse rounded-full bg-[#EFE7DA]" />
                              <div className="h-2 w-[68%] animate-pulse rounded-full bg-[#F4EFE6]" />
                            </div>
                          </div>
                        ) : (
                          <>
                            {msg.leadLine && (
                              <p
                                className="mb-1 font-display font-bold"
                                style={{ color: msgBuddy.colorDeep }}
                              >
                                “{msg.leadLine}”
                              </p>
                            )}
                            <BuddyMessageText text={msg.text} />
                            {msg.citations && msg.citations.length > 0 && (
                              <div className="mt-2.5 space-y-1 border-t border-[#F1EAE0] pt-2">
                                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5B8A68]">
                                  RAG 참고 근거
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {msg.citations.map((c) => (
                                    <Link
                                      key={`${msg.id}-cite-${c.to}-${c.section}`}
                                      to={c.to}
                                      onClick={() => setOpen(false)}
                                      className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#CEE0D0] bg-[#EEF4EF]/85 px-2 py-0.5 text-[10px] font-medium text-[#3E5D42] transition-colors hover:border-[#5B8A68] hover:bg-white"
                                    >
                                      <span className="truncate">{c.title}</span>
                                      <span className="text-[#8C7E71]">›</span>
                                      <span className="truncate font-semibold">{c.section}</span>
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            )}
                            {!msg.synthetic && !isStreamingBubble && msg.text.trim().length > 0 && (
                              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#F1EAE0] pt-2">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyMessage(msg.id, msg.text)}
                                  aria-label="답변 복사"
                                  title="답변 복사"
                                  className="inline-flex items-center gap-1 rounded-full border border-[#E8DFD3] bg-[#FAF8F3] px-2 py-0.5 text-[10px] font-semibold text-[#7A6E63] transition-colors hover:border-[#2B2520] hover:text-[#2B2520]"
                                >
                                  {copiedMsgId === msg.id ? (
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
                                {msg.source === 'rag-api' && msg.queryLogId && msg.feedbackToken && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={msg.feedbackPending}
                                      onClick={() => void handleFeedback(msg.id, 'UP')}
                                      aria-label="도움이 되었어요"
                                      title="도움이 되었어요"
                                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-50 ${
                                        msg.feedback === 'UP'
                                          ? 'border-[#7A9E7E] bg-[#EEF4EF] text-[#4F7253]'
                                          : 'border-[#E8DFD3] bg-[#FAF8F3] text-[#7A6E63] hover:border-[#7A9E7E] hover:text-[#4F7253]'
                                      }`}
                                    >
                                      <ThumbsUp className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={msg.feedbackPending}
                                      onClick={() => void handleFeedback(msg.id, 'DOWN')}
                                      aria-label="아쉬워요"
                                      title="아쉬워요"
                                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-50 ${
                                        msg.feedback === 'DOWN'
                                          ? 'border-[#E06D53] bg-[#FCEEE9] text-[#B84734]'
                                          : 'border-[#E8DFD3] bg-[#FAF8F3] text-[#7A6E63] hover:border-[#E06D53] hover:text-[#B84734]'
                                      }`}
                                    >
                                      <ThumbsDown className="h-3 w-3" />
                                    </button>
                                    {msg.feedback && (
                                      <span className="ml-0.5 text-[10px] font-medium text-[#8C7E71]">
                                        {msg.feedback === 'UP' ? '고마워요!' : '개선할게요!'}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                      {msg.links && msg.links.length > 0 && (
                        <div className="space-y-1.5">
                          {msg.links.map((item) => (
                            <Link
                              key={`${msg.id}-${item.to}`}
                              to={item.to}
                              onClick={() => setOpen(false)}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[#E8DFD3] bg-white/90 px-3 py-2 text-xs transition-colors hover:border-[#7A9E7E] hover:bg-[#EEF4EF]/60"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[#2B2520]">{item.label}</p>
                                {item.meta && (
                                  <p className="font-mono text-[10px] text-[#8C7E71]">{item.meta}</p>
                                )}
                              </div>
                              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#7A9E7E]" />
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              </div>

              {showScrollToBottom && (
                <button
                  type="button"
                  onClick={scrollToBottom}
                  aria-label="맨 아래로 이동"
                  className="absolute bottom-3 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-[#DFD4C4] bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#4A4038] shadow-md backdrop-blur-sm transition-colors hover:border-[#2B2520] hover:text-[#2B2520]"
                >
                  <ArrowDown className="h-3 w-3" />
                  <span>최신 내용 보기</span>
                </button>
              )}
            </div>

            {/* Quick Prompt Chips (clean scrollbar-free horizontal row) */}
            <div className="border-t border-[#ECE4D8] bg-[#F4EFE6]/70 px-3 py-2">
              <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {(docContext
                  ? aiEnabled
                    ? CONTEXT_QUICK_PROMPTS[docContext.type]
                    : [docContext.type === 'POST' ? '이 글 핵심만 요약해 줘' : '이 프로젝트 핵심만 요약해 줘']
                  : pinnedBuddy
                    ? buddy.quickQuestions
                    : AUTO_QUICK_QUESTIONS
                ).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={thinking}
                    onClick={() => void handleSend(q)}
                    className="shrink-0 rounded-full border border-[#DFD4C4] bg-white px-2.5 py-1 text-[11px] font-medium text-[#4A4038] transition-colors hover:border-[#7A9E7E] hover:text-[#4F7253] disabled:opacity-45"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Form */}
            <form
              onSubmit={onSubmit}
              className="flex items-center gap-2 border-t border-[#E8DFD3] bg-white px-3 py-2.5"
            >
              <input
                ref={inputRef}
                type="text"
                maxLength={500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="질문하면 자동으로 담당 버디가 답해줘요..."
                className="flex-1 rounded-xl bg-[#FAF8F3] px-3 py-2 text-xs text-[#2B2520] placeholder-[#9B8E80] outline-none ring-1 ring-[#E8DFD3] transition-shadow focus:ring-[#7A9E7E] sm:text-[13px]"
              />
              {thinking ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label="응답 중지"
                  title="응답 중지"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E06D53] text-white transition-colors hover:bg-[#B84734]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="질문 보내기"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white transition-opacity disabled:opacity-40"
                  style={{ backgroundColor: buddy.color }}
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
