import { type FormEvent, type MouseEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Copy,
  KeyRound,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import {
  BUDDIES,
  SECRET_ADMIN_SEQUENCE,
  isAdminEntranceUnlocked,
  openBuddyChat,
  unlockAdminEntrance,
  type BuddyChatHandoff,
  type BuddyId,
} from '../../content/buddies';
import heroDeskBg from '../../assets/buddies/hero_cozy_desk_bg.webp';
import {
  getBuddyRouteReason,
  routeBuddy,
  streamBuddyAgent,
  submitBuddyFeedback,
  type BuddyAgentResponse,
  type BuddyHistoryTurn,
} from '../../services/buddyRouter';
import { copyTextToClipboard } from '../../utils/clipboard';
import { BuddyMessageText } from '../common/BuddyMessageText';

interface HeroProps {
  headline?: string;
}

type StageMode = 'idle' | 'peeking' | 'responding';
type BuddyMood = 'roaming' | 'resting' | 'reacting';

interface BuddyState {
  id: BuddyId;
  x: number; // % 10..90
  y: number; // % 16..68 (above bottom prompt bar)
  targetX: number;
  targetY: number;
  facingRight: boolean;
  mood: BuddyMood;
  pauseUntil: number;
  reactUntil: number;
  bubbleText: string | null;
  bubbleUntil: number;
  restPose: 'main' | 'alt';
}

interface CrumbMarker {
  id: number;
  x: number;
  y: number;
}

const SAMPLE_PROMPTS: { label: string; query: string; hintBuddy: BuddyId }[] = [
  { label: '사이트 운영 구조', query: '이 사이트는 어떻게 돌아가?', hintBuddy: 'buggy' },
  { label: '개발자 소개 · 강점', query: '어떤 개발자인지 소개해 줘', hintBuddy: 'lumo' },
  { label: '대표 프로젝트 3줄 요약', query: '대표 프로젝트 3줄로 요약해 줘', hintBuddy: 'pip' },
];

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getIdleBounds(id: BuddyId): { minY: number; maxY: number; speed: number } {
  if (id === 'lumo') return { minY: 20, maxY: 48, speed: 10 }; // floats gently in sunlit air above the desk
  if (id === 'pip') return { minY: 60, maxY: 73, speed: 16 }; // energetic hopping right on the wooden desk
  return { minY: 59, maxY: 72, speed: 11 }; // curious left-right exploring right on the wooden desk
}

function createInitialBuddies(): Record<BuddyId, BuddyState> {
  const now = performance.now();
  return {
    buggy: {
      id: 'buggy',
      x: 26,
      y: 66,
      targetX: 44,
      targetY: 67,
      facingRight: true,
      mood: 'roaming',
      pauseUntil: 0,
      reactUntil: 0,
      bubbleText: '오, 이건 원리부터 파보면 재밌겠어요!',
      bubbleUntil: now + 3800,
      restPose: 'alt',
    },
    lumo: {
      id: 'lumo',
      x: 48,
      y: 32,
      targetX: 64,
      targetY: 30,
      facingRight: true,
      mood: 'roaming',
      pauseUntil: 0,
      reactUntil: 0,
      bubbleText: null,
      bubbleUntil: 0,
      restPose: 'main',
    },
    pip: {
      id: 'pip',
      x: 68,
      y: 67,
      targetX: 54,
      targetY: 65,
      facingRight: false,
      mood: 'roaming',
      pauseUntil: 0,
      reactUntil: 0,
      bubbleText: null,
      bubbleUntil: 0,
      restPose: 'main',
    },
  };
}

export function Hero({ headline }: HeroProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buddyNodeRefs = useRef<Record<BuddyId, HTMLDivElement | null>>({
    buggy: null,
    lumo: null,
    pip: null,
  });
  const buddiesRef = useRef<Record<BuddyId, BuddyState>>(createInitialBuddies());
  const hoveredBuddyRef = useRef<BuddyId | null>(null);
  const stageModeRef = useRef<StageMode>('idle');
  const secretSeqRef = useRef<{ clicks: BuddyId[]; lastAt: number }>({ clicks: [], lastAt: 0 });

  const [, setBuddies] = useState<Record<BuddyId, BuddyState>>(() =>
    createInitialBuddies(),
  );
  const [hoveredBuddy, setHoveredBuddy] = useState<BuddyId | null>(null);
  const [crumb, setCrumb] = useState<CrumbMarker | null>(null);
  const [adminUnlocked, setAdminUnlocked] = useState(() => isAdminEntranceUnlocked());

  // Prompt & Router State Machine: idle -> peeking -> responding
  const [stageMode, setStageMode] = useState<StageMode>('idle');
  const [question, setQuestion] = useState('');
  const [submittedQuestion, setSubmittedQuestion] = useState('');
  const [submittedBuddyId, setSubmittedBuddyId] = useState<BuddyId | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [thinkingStep, setThinkingStep] = useState(0);
  const [agentReply, setAgentReply] = useState<BuddyAgentResponse | null>(null);
  const [heroTurns, setHeroTurns] = useState<BuddyChatHandoff[]>([]);
  const [previousBuddyId, setPreviousBuddyId] = useState<BuddyId | null>(null);
  const [activeTurnNumber, setActiveTurnNumber] = useState<number>(0);
  const [replyFeedback, setReplyFeedback] = useState<'UP' | 'DOWN' | null>(null);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [copiedReply, setCopiedReply] = useState(false);
  const heroTurnsRef = useRef<BuddyChatHandoff[]>([]);
  const totalTurnsRef = useRef<number>(0);
  const activeQueryLogIdRef = useRef<number | undefined>(undefined);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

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

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Live typing preview: who is raising their hand while user types!
  const liveRoute = useMemo(() => {
    if (!question.trim()) return null;
    return routeBuddy(question);
  }, [question]);

  useEffect(() => {
    stageModeRef.current = stageMode;
  }, [stageMode]);

  useEffect(() => {
    activeQueryLogIdRef.current = agentReply?.queryLogId;
  }, [agentReply?.queryLogId]);

  // Autonomous roaming loop (runs ONLY in 'idle' mode; pauses when off-screen or prefers-reduced-motion; updates DOM directly)
  const isIdleStage = stageMode === 'idle';
  useEffect(() => {
    if (!isIdleStage) return;

    let frameId = 0;
    let running = false;
    let visible = true;
    const reducedMotionMq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = reducedMotionMq?.matches ?? false;
    let lastTime = performance.now();
    let lastSpeechTime = performance.now();

    const stopLoop = () => {
      if (frameId) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }
      running = false;
    };

    const startLoop = () => {
      if (running || !visible || reducedMotion) return;
      running = true;
      lastTime = performance.now();
      frameId = window.requestAnimationFrame(step);
    };

    const step = (now: number) => {
      if (!visible || reducedMotion || stageModeRef.current !== 'idle') {
        stopLoop();
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const current = buddiesRef.current;
      const next: Record<BuddyId, BuddyState> = { ...current };
      let visualStateChanged = false;

      const shouldChatter = now - lastSpeechTime > 5200;
      const chatterCandidate = shouldChatter ? pickRandom<BuddyId>(['buggy', 'lumo', 'pip']) : null;
      if (shouldChatter) lastSpeechTime = now;

      (['buggy', 'lumo', 'pip'] as BuddyId[]).forEach((id) => {
        const prev = current[id];
        const b = { ...prev };
        const { minY, maxY, speed } = getIdleBounds(id);

        if (b.bubbleText && now > b.bubbleUntil) {
          b.bubbleText = null;
        }

        if (chatterCandidate === id && !b.bubbleText && b.mood !== 'reacting') {
          const anyoneSpeaking = (['buggy', 'lumo', 'pip'] as BuddyId[]).some(
            (other) => current[other].bubbleText !== null,
          );
          if (!anyoneSpeaking) {
            b.bubbleText = pickRandom(BUDDIES[id].idleLines);
            b.bubbleUntil = now + 3400;
          }
        }

        if (b.mood === 'reacting') {
          if (now >= b.reactUntil) {
            b.mood = 'roaming';
            b.targetX = clamp(12 + Math.random() * 76, 12, 88);
            b.targetY = clamp(minY + Math.random() * (maxY - minY), minY, maxY);
          }
        } else if (hoveredBuddyRef.current === id) {
          b.mood = 'resting';
        } else if (b.mood === 'resting') {
          if (now >= b.pauseUntil) {
            b.mood = 'roaming';
            b.targetX = clamp(12 + Math.random() * 76, 12, 88);
            b.targetY = clamp(minY + Math.random() * (maxY - minY), minY, maxY);
          }
        } else {
          const dx = b.targetX - b.x;
          const dy = b.targetY - b.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 1.4) {
            b.mood = 'resting';
            b.pauseUntil = now + 1500 + Math.random() * 2200;
            b.restPose = Math.random() > 0.45 ? 'alt' : 'main';
          } else {
            const stepDist = Math.min(dist, speed * dt);
            b.x = clamp(b.x + (dx / dist) * stepDist, 10, 90);
            b.y = clamp(b.y + (dy / dist) * stepDist, minY, maxY);
            if (Math.abs(dx) > 0.4) {
              b.facingRight = dx > 0;
            }
          }
        }

        if (
          b.mood !== prev.mood ||
          b.bubbleText !== prev.bubbleText ||
          b.facingRight !== prev.facingRight ||
          b.restPose !== prev.restPose
        ) {
          visualStateChanged = true;
        }

        const node = buddyNodeRefs.current[id];
        if (node) {
          node.style.left = `${b.x}%`;
          node.style.top = `${b.y}%`;
          const isElevated = hoveredBuddyRef.current === id || b.mood === 'reacting';
          node.style.zIndex = String(Math.round(b.y) + (isElevated ? 35 : 10));
        }

        next[id] = b;
      });

      buddiesRef.current = next;
      if (visualStateChanged) {
        setBuddies(next);
      }
      frameId = window.requestAnimationFrame(step);
    };

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    reducedMotionMq?.addEventListener('change', onReducedMotionChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && stageRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          visible = entries[0]?.isIntersecting ?? true;
          if (visible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.05 },
      );
      observer.observe(stageRef.current);
    }

    startLoop();
    return () => {
      stopLoop();
      observer?.disconnect();
      reducedMotionMq?.removeEventListener('change', onReducedMotionChange);
    };
  }, [isIdleStage]);

  // Click empty stage in Idle mode -> buddies rush over to explore!
  const handleStageClick = (e: MouseEvent<HTMLDivElement>) => {
    if (stageMode === 'responding') return;
    if (stageMode === 'peeking' && !question.trim()) {
      setIsInputFocused(false);
      setStageMode('idle');
      return;
    }
    if (!stageRef.current || stageMode !== 'idle') return;

    const rect = stageRef.current.getBoundingClientRect();
    const clickX = clamp(((e.clientX - rect.left) / rect.width) * 100, 12, 88);
    const clickY = clamp(((e.clientY - rect.top) / rect.height) * 100, 18, 66);

    const markerId = Date.now();
    setCrumb({ id: markerId, x: clickX, y: clickY });
    window.setTimeout(() => {
      setCrumb((prev) => (prev?.id === markerId ? null : prev));
    }, 1200);

    const now = performance.now();
    const next = { ...buddiesRef.current };
    (['buggy', 'lumo', 'pip'] as BuddyId[]).forEach((id, idx) => {
      const { minY, maxY } = getIdleBounds(id);
      const spreadX = (idx - 1) * 10;
      const b = { ...next[id] };
      b.mood = 'roaming';
      b.pauseUntil = 0;
      b.targetX = clamp(clickX + spreadX, 11, 89);
      b.targetY = clamp(id === 'lumo' ? Math.min(clickY, maxY) : clickY, minY, maxY);
      b.facingRight = b.targetX >= b.x;
      if (id === 'buggy') {
        b.bubbleText = '오? 저기 뭐가 있나 봐요!';
        b.bubbleUntil = now + 2400;
      }
      next[id] = b;
    });
    buddiesRef.current = next;
    setBuddies(next);
  };

  const handleBuddyClick = (e: MouseEvent<HTMLButtonElement>, id: BuddyId) => {
    e.stopPropagation();

    // If already in peeking/responding mode, clicking a buddy focuses input or switches attention
    if (stageMode === 'responding') {
      openBuddyChat({ buddyId: id });
      return;
    }

    const now = performance.now();
    const seq = secretSeqRef.current;
    const recentClicks = now - seq.lastAt > 8000 ? [] : seq.clicks;
    const nextClicks = [...recentClicks, id].slice(-SECRET_ADMIN_SEQUENCE.length);
    secretSeqRef.current = { clicks: nextClicks, lastAt: now };

    const isSecretMatched =
      nextClicks.length === SECRET_ADMIN_SEQUENCE.length &&
      SECRET_ADMIN_SEQUENCE.every((expected, idx) => nextClicks[idx] === expected);

    const next = { ...buddiesRef.current };

    if (isSecretMatched) {
      secretSeqRef.current = { clicks: [], lastAt: 0 };
      unlockAdminEntrance();
      setAdminUnlocked(true);

      const secretLines: Record<BuddyId, string> = {
        pip: '비밀 신호 확인! 🚩',
        lumo: '비밀 연구실 문이 열렸어요 ✨',
        buggy: '관리자 입구 오픈! 🔑',
      };
      (['buggy', 'lumo', 'pip'] as BuddyId[]).forEach((buddyId) => {
        const member = { ...next[buddyId] };
        member.mood = 'reacting';
        member.reactUntil = now + 2600;
        member.bubbleText = secretLines[buddyId];
        member.bubbleUntil = now + 4500;
        next[buddyId] = member;
      });
    } else {
      const b = { ...next[id] };
      b.mood = 'reacting';
      b.reactUntil = now + 2200;
      b.bubbleText = pickRandom(BUDDIES[id].clickLines);
      b.bubbleUntil = now + 3800;
      next[id] = b;
    }

    buddiesRef.current = next;
    setBuddies(next);
  };

  const handleGatherAll = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setThinking(false);
    setStreaming(false);
    setAgentReply(null);
    heroTurnsRef.current = [];
    totalTurnsRef.current = 0;
    setHeroTurns([]);
    setPreviousBuddyId(null);
    setActiveTurnNumber(0);
    setReplyFeedback(null);
    setSubmittedQuestion('');
    setSubmittedBuddyId(null);
    setStageMode('idle');
    const now = performance.now();
    const next = { ...buddiesRef.current };
    const spots: Record<BuddyId, { x: number; y: number; line: string }> = {
      buggy: { x: 36, y: 66, line: '집합 완료! 🔍' },
      lumo: { x: 50, y: 34, line: '다 같이 모였어요 ✨' },
      pip: { x: 64, y: 66, line: '준비 끝! 가즈아! 🚩' },
    };

    (['buggy', 'lumo', 'pip'] as BuddyId[]).forEach((id) => {
      const b = { ...next[id] };
      b.mood = 'roaming';
      b.pauseUntil = 0;
      b.targetX = spots[id].x;
      b.targetY = spots[id].y;
      b.facingRight = spots[id].x >= b.x;
      b.bubbleText = spots[id].line;
      b.bubbleUntil = now + 3000;
      next[id] = b;
    });
    buddiesRef.current = next;
    setBuddies(next);
  };

  const handleInputFocus = () => {
    setIsInputFocused(true);
    if (stageMode !== 'responding') {
      setStageMode('peeking');
    }
  };

  const handleInputBlur = () => {
    setIsInputFocused(false);
    // Return gently to idle if user didn't type anything and isn't viewing an answer
    window.setTimeout(() => {
      if (stageModeRef.current === 'peeking' && !inputRef.current?.value.trim()) {
        setStageMode('idle');
      }
    }, 180);
  };

  const runPromptSubmit = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || thinking || streaming) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const priorTurns = heroTurnsRef.current;
    const priorTotalTurns = totalTurnsRef.current;
    const lastTurn = priorTurns.length > 0 ? priorTurns[priorTurns.length - 1] : null;
    const lastHeroBuddyId = lastTurn?.reply.buddyId;
    const rawRoute = routeBuddy(text);
    const initialRoute =
      rawRoute.confidence === 'default' && lastHeroBuddyId
        ? {
            buddyId: lastHeroBuddyId,
            reason: getBuddyRouteReason(lastHeroBuddyId),
            matchedKeywords: [],
            confidence: 'medium' as const,
          }
        : rawRoute;

    const recentHistory: BuddyHistoryTurn[] = priorTurns.slice(-2).flatMap((turn) => [
      { role: 'user' as const, content: turn.question.slice(0, 500) },
      { role: 'assistant' as const, content: turn.reply.answer.slice(0, 750) },
    ]);

    setSubmittedQuestion(text);
    setSubmittedBuddyId(initialRoute.buddyId);
    setPreviousBuddyId(lastHeroBuddyId ?? null);
    setActiveTurnNumber(priorTotalTurns + 1);
    setQuestion('');
    setThinking(true);
    setStreaming(true);
    setStageMode('responding');
    setAgentReply(null);
    setReplyFeedback(null);
    setCopiedReply(false);

    const commitHeroTurn = (finalReply: BuddyAgentResponse) => {
      if (!finalReply.answer.trim()) return;
      const completedTurn: BuddyChatHandoff = {
        question: text,
        reply: {
          buddyId: finalReply.buddyId,
          leadLine: finalReply.leadLine,
          answer: finalReply.answer,
          links: finalReply.links,
          citations: finalReply.citations,
          model: finalReply.model,
          source: finalReply.source,
          queryLogId: finalReply.queryLogId,
          feedbackToken: finalReply.feedbackToken,
        },
      };
      const updatedTurns = [...priorTurns, completedTurn].slice(-8);
      heroTurnsRef.current = updatedTurns;
      totalTurnsRef.current = priorTotalTurns + 1;
      setHeroTurns(updatedTurns);
    };

    try {
      const reply = await streamBuddyAgent(text, {
        lastBuddyId: lastHeroBuddyId,
        history: recentHistory,
        signal: controller.signal,
        callbacks: {
          onMeta: (meta) => {
            if (controller.signal.aborted) return;
            const resolvedRoute =
              meta.buddyId === initialRoute.buddyId
                ? initialRoute
                : {
                    buddyId: meta.buddyId,
                    reason: getBuddyRouteReason(meta.buddyId),
                    matchedKeywords: [],
                    confidence: 'high' as const,
                  };
            setAgentReply({
              buddyId: meta.buddyId,
              route: resolvedRoute,
              leadLine: meta.leadLine,
              answer: '',
              links: meta.links,
              citations: meta.citations,
              model: meta.model,
              source: meta.source,
            });
          },
          onDelta: (_delta, accumulated) => {
            if (controller.signal.aborted) return;
            setThinking(false);
            setAgentReply((prev) =>
              prev
                ? { ...prev, answer: accumulated }
                : {
                    buddyId: initialRoute.buddyId,
                    route: initialRoute,
                    leadLine: '',
                    answer: accumulated,
                    source: 'rag-api',
                  },
            );
          },
        },
      });

      if (abortControllerRef.current !== controller) return;

      if (reply.aborted) {
        if (!reply.answer.trim()) {
          if (lastTurn) {
            setSubmittedQuestion(lastTurn.question);
            setSubmittedBuddyId(lastTurn.reply.buddyId);
            setActiveTurnNumber(priorTotalTurns);
            setPreviousBuddyId(priorTurns.length >= 2 ? priorTurns[priorTurns.length - 2].reply.buddyId : null);
            setReplyFeedback(lastTurn.reply.feedback ?? null);
            setAgentReply({
              buddyId: lastTurn.reply.buddyId,
              route: {
                buddyId: lastTurn.reply.buddyId,
                reason: getBuddyRouteReason(lastTurn.reply.buddyId),
                matchedKeywords: [],
                confidence: 'high',
              },
              leadLine: lastTurn.reply.leadLine ?? '',
              answer: lastTurn.reply.answer,
              links: lastTurn.reply.links,
              citations: lastTurn.reply.citations,
              model: lastTurn.reply.model,
              source: lastTurn.reply.source ?? 'rag-api',
              queryLogId: lastTurn.reply.queryLogId,
              feedbackToken: lastTurn.reply.feedbackToken,
            });
          } else {
            setAgentReply(null);
            setActiveTurnNumber(0);
            setStageMode('idle');
          }
        } else {
          setAgentReply(reply);
          commitHeroTurn(reply);
        }
        return;
      }

      setAgentReply(reply);
      commitHeroTurn(reply);
    } catch {
      if (abortControllerRef.current !== controller) return;
      setAgentReply((prev) =>
        prev?.answer.trim()
          ? prev
          : {
              buddyId: initialRoute.buddyId,
              route: initialRoute,
              leadLine: '잠시 응답을 처리하지 못했어요.',
              answer: '네트워크 상태를 확인한 뒤 다시 질문해 주세요.',
              source: 'mock-router',
            },
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setThinking(false);
        setStreaming(false);
      }
    }
  };

  const stopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runPromptSubmit(question);
  };

  const resetToIdle = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setAgentReply(null);
    heroTurnsRef.current = [];
    totalTurnsRef.current = 0;
    setHeroTurns([]);
    setPreviousBuddyId(null);
    setActiveTurnNumber(0);
    setReplyFeedback(null);
    setCopiedReply(false);
    setQuestion('');
    setSubmittedQuestion('');
    setSubmittedBuddyId(null);
    setThinking(false);
    setStreaming(false);
    setStageMode('idle');
  };

  const handleHeroFeedback = async (feedback: 'UP' | 'DOWN') => {
    if (!agentReply?.queryLogId || !agentReply.feedbackToken || feedbackSubmitting) return;
    const targetQueryLogId = agentReply.queryLogId;
    const targetFeedbackToken = agentReply.feedbackToken;
    setFeedbackSubmitting(true);
    const ok = await submitBuddyFeedback(targetQueryLogId, targetFeedbackToken, feedback);
    if (ok) {
      if (activeQueryLogIdRef.current === targetQueryLogId) {
        setReplyFeedback(feedback);
      }
      const updatedTurns = heroTurnsRef.current.map((turn) =>
        turn.reply.queryLogId === targetQueryLogId
          ? { ...turn, reply: { ...turn.reply, feedback } }
          : turn,
      );
      heroTurnsRef.current = updatedTurns;
      setHeroTurns(updatedTurns);
    }
    setFeedbackSubmitting(false);
  };

  const handleCopyHeroReply = async () => {
    if (!agentReply?.answer.trim()) return;
    const ok = await copyTextToClipboard(agentReply.answer);
    if (ok) {
      setCopiedReply(true);
      window.setTimeout(() => setCopiedReply(false), 1800);
    }
  };

  // Compute exact display coordinates & scale for each buddy across the 3 states!
  const getBuddyDisplay = (id: BuddyId) => {
    const b = buddiesRef.current[id];
    const profile = BUDDIES[id];

    // 1) PEEKING STATE: all 3 huddle curiously right above the central prompt card!
    if (stageMode === 'peeking') {
      const peekX: Record<BuddyId, number> = isMobile
        ? { buggy: 22, lumo: 50, pip: 78 }
        : { buggy: 34, lumo: 50, pip: 66 };
      const peekTilt: Record<BuddyId, number> = { buggy: 6, lumo: 0, pip: -6 };
      const isLiveWinner = liveRoute?.buddyId === id;

      return {
        x: peekX[id],
        y: isMobile ? (isLiveWinner ? 56 : 63) : isLiveWinner ? 62 : 69,
        scale: isLiveWinner ? (isMobile ? 1.06 : 1.12) : isMobile ? 0.92 : 0.98,
        opacity: 1,
        rotate: isLiveWinner ? 0 : peekTilt[id],
        zIndex: isLiveWinner ? 35 : 25,
        sprite: isLiveWinner ? profile.sprites.react : profile.sprites.main,
        flip: false,
        motionClass: isLiveWinner ? 'animate-buddy-hop' : 'animate-buddy-breathe',
        bubble: isLiveWinner
          ? id === 'buggy'
            ? '오, 제 전문 분야예요!'
            : id === 'lumo'
              ? '따뜻하게 정리해 드릴게요 ✨'
              : '좋아요! 바로 맡겨주세요!'
          : null,
        smoothTransition: true,
      };
    }

    // 2) RESPONDING STATE: routed buddy zooms forward into spotlight, others wait in back!
    if (stageMode === 'responding') {
      const activeWinnerId: BuddyId =
        agentReply?.buddyId ?? submittedBuddyId ?? liveRoute?.buddyId ?? 'buggy';
      const isWinner = id === activeWinnerId;

      if (isWinner) {
        return {
          x: isMobile ? 50 : 24, // Mobile: centered up top above card; Desktop: left-center on desk!
          y: isMobile ? 21 : 55,
          scale: isMobile ? 1.06 : 1.28,
          opacity: 1,
          rotate: 0,
          zIndex: 45,
          sprite: thinking ? profile.sprites.active : profile.sprites.react,
          flip: false,
          motionClass: thinking ? 'animate-buddy-hop' : 'animate-buddy-react',
          bubble: null, // Rendered as the big spotlight response card!
          smoothTransition: true,
        };
      }

      // The other 2 buddies step back gracefully, cleanly visible on both mobile and desktop!
      const waiters = (['buggy', 'lumo', 'pip'] as BuddyId[]).filter(
        (other) => other !== activeWinnerId,
      );
      const waitIdx = waiters.indexOf(id);
      return {
        x: isMobile ? (waitIdx === 0 ? 18 : 82) : waitIdx === 0 ? 89 : 92,
        y: isMobile ? 23 : waitIdx === 0 ? 38 : 65,
        scale: isMobile ? 0.64 : 0.72,
        opacity: isMobile ? 0.6 : 0.72,
        rotate: 0,
        zIndex: 12,
        sprite: profile.sprites.main,
        flip: isMobile ? waitIdx === 1 : true,
        motionClass: 'animate-buddy-breathe',
        bubble: null,
        smoothTransition: true,
      };
    }

    // 3) IDLE ROAMING STATE
    let sprite = profile.sprites.main;
    let motionClass = 'animate-buddy-breathe';

    if (b.mood === 'reacting') {
      sprite = profile.sprites.react;
      motionClass = 'animate-buddy-react';
    } else if (b.mood === 'roaming') {
      if (id === 'pip') {
        sprite = profile.sprites.active; // pip_dash
        motionClass = 'animate-buddy-hop';
      } else if (id === 'lumo') {
        sprite = profile.sprites.active; // lumo_glow
        motionClass = 'animate-buddy-float';
      } else {
        sprite = profile.sprites.main;
        motionClass = 'animate-buddy-waddle';
      }
    } else {
      sprite = b.restPose === 'alt' ? profile.sprites.alt : profile.sprites.main;
      motionClass = id === 'lumo' ? 'animate-buddy-float' : 'animate-buddy-breathe';
    }

    return {
      x: b.x,
      y: b.y,
      scale: 1,
      opacity: 1,
      rotate: 0,
      zIndex: Math.round(b.y) + (hoveredBuddy === id || b.mood === 'reacting' ? 35 : 10),
      sprite,
      flip: !b.facingRight,
      motionClass,
      bubble: b.bubbleText,
      smoothTransition: false,
    };
  };

  const spotlightBuddy = agentReply ? BUDDIES[agentReply.buddyId] : null;
  const activeThinkingBuddy =
    BUDDIES[agentReply?.buddyId ?? submittedBuddyId ?? liveRoute?.buddyId ?? 'buggy'];

  // idle DOM 직접 갱신과 peeking/responding 전환 시 React style 경합을 원천 차단
  useLayoutEffect(() => {
    (['buggy', 'lumo', 'pip'] as BuddyId[]).forEach((id) => {
      const node = buddyNodeRefs.current[id];
      if (!node) return;
      const d = getBuddyDisplay(id);
      node.style.left = `${d.x}%`;
      node.style.top = `${d.y}%`;
      node.style.zIndex = String(d.zIndex);
    });
  });

  return (
    <section className="relative overflow-hidden bg-[#FAF8F3] pb-8 pt-4 sm:pb-14 sm:pt-7">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-8">
        {/* Clean Editorial Top Row */}
        <div className="flex flex-col justify-between gap-3.5 pb-4 sm:flex-row sm:items-end sm:gap-4 sm:pb-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5DACB] bg-white px-3 py-1 text-[11px] font-semibold text-[#62574D] shadow-2xs sm:text-xs">
              <span className="h-2 w-2 rounded-full bg-[#7A9E7E]" />
              <span>BW.lab · AI Buddies Playground</span>
            </div>
            <h1 className="break-keep font-display text-[1.6rem] font-extrabold leading-[1.24] tracking-tight text-[#2B2520] sm:text-4xl lg:text-[2.55rem] lg:leading-[1.16]">
              {headline || '생각하고, 묻고, 만들어 보는 작은\u00A0연구실'}
            </h1>
            <p className="max-w-2xl break-keep text-[13px] leading-relaxed text-[#62574D] sm:text-[15px]">
              질문을 입력하면{' '}
              <strong className="font-semibold text-[#4F7253]">buggy</strong> ·{' '}
              <strong className="font-semibold text-[#B37B12]">lumo</strong> ·{' '}
              <strong className="font-semibold text-[#B84734]">pip</strong> 중 딱 맞는 친구가
              앞으로 나와 답해줘요.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/lab"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-4 py-2 text-xs font-semibold text-[#FAF8F3] transition-colors hover:bg-[#4F7253] sm:py-2.5 sm:text-sm"
            >
              <span>IT Lab 보기</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD4C4] bg-white px-4 py-2 text-xs font-semibold text-[#2B2520] transition-colors hover:border-[#E06D53] hover:text-[#B84734] sm:py-2.5 sm:text-sm"
            >
              <span>Projects</span>
            </Link>
          </div>
        </div>

        {/* ================================================================
            LIVING HERO STAGE (Idle Roam -> Focus Peek -> Auto-Route Spotlight)
            ================================================================ */}
        <div
          ref={stageRef}
          onClick={handleStageClick}
          role="region"
          aria-label="AI Buddies 인터랙티브 히어로 캔버스"
          className="relative flex h-[520px] w-full cursor-pointer select-none flex-col justify-between overflow-hidden rounded-[1.6rem] border border-[#E2D5C3] bg-[#FAF8F3] shadow-[0_24px_56px_-26px_rgba(64,48,34,0.24)] sm:h-[580px] sm:rounded-[2rem] lg:h-[620px]"
        >
          {/* Full-Bleed Cozy Hand-Drawn Wooden Desk Background */}
          <img
            src={heroDeskBg}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
          />

          {/* Subtle Cream Contrast Wash + Dynamic Character Spotlight (makes flat 2D colors pop!) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{
              background:
                stageMode === 'responding' && spotlightBuddy
                  ? `radial-gradient(ellipse 52% 50% at 24% 52%, ${spotlightBuddy.color}2B, rgba(250, 248, 243, 0.14) 70%)`
                  : 'linear-gradient(to bottom, rgba(250, 248, 243, 0.24) 0%, rgba(250, 248, 243, 0.1) 42%, rgba(43, 37, 32, 0.04) 100%)',
            }}
          />

          {/* Top Status & Controls Bar */}
          <div className="pointer-events-none relative z-30 flex items-center justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-5">
            <div className="inline-flex min-w-0 items-center gap-2 rounded-full border border-[#E5DACB] bg-white/92 px-3 py-1.5 text-[11px] font-semibold text-[#62574D] backdrop-blur-sm sm:px-3.5">
              <span
                className="h-2 w-2 shrink-0 animate-pulse rounded-full"
                style={{
                  backgroundColor:
                    stageMode === 'responding' && spotlightBuddy
                      ? spotlightBuddy.color
                      : stageMode === 'peeking'
                        ? '#F4C553'
                        : '#7A9E7E',
                }}
              />
              <span className="truncate">
                {stageMode === 'idle' && (
                  <>
                    <span className="sm:hidden">입력창을 누르면 친구들이 빼꼼!</span>
                    <span className="hidden sm:inline">
                      자유 배회 중 · 아래 입력창을 누르면 세 친구가 빼꼼 모여요!
                    </span>
                  </>
                )}
                {stageMode === 'peeking' &&
                  (liveRoute
                    ? `${BUDDIES[liveRoute.buddyId].name} (${BUDDIES[liveRoute.buddyId].titleKo}) 준비 중!`
                    : '입력창 위에서 빼꼼 기다리는 중...')}
                {stageMode === 'responding' &&
                  (thinking
                    ? '딱 맞는 친구를 부르는 중...'
                    : streaming
                      ? `${spotlightBuddy?.name}가 답변을 작성 중이에요...`
                      : `${spotlightBuddy?.name} (${spotlightBuddy?.titleKo})가 답변했어요!`)}
              </span>
            </div>

            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
              <AnimatePresence>
                {adminUnlocked && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85, x: 6 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.22 }}
                  >
                    <a
                      href="/admin/login"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#CEE0D0] bg-[#EEF4EF]/95 px-3 py-1.5 text-[11px] font-semibold text-[#4F7253] shadow-2xs transition-colors hover:border-[#4F7253] hover:bg-[#4F7253] hover:text-white sm:gap-1.5 sm:px-3.5"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>Studio Admin</span>
                    </a>
                  </motion.div>
                )}
              </AnimatePresence>
              {stageMode === 'responding' ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    resetToIdle();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2D6C5] bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#4A4038] shadow-2xs transition-colors hover:border-[#2B2520] hover:text-[#2B2520] sm:gap-1.5 sm:px-3.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>다시 놀기</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGatherAll}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2D6C5] bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#4A4038] shadow-2xs transition-colors hover:border-[#7A9E7E] hover:text-[#4F7253] sm:gap-1.5 sm:px-3.5"
                >
                  <Users className="h-3.5 w-3.5 text-[#7A9E7E]" />
                  <span>모여라!</span>
                </button>
              )}
            </div>
          </div>

          {/* Click-to-Attract Sparkle Marker (Idle Mode) */}
          <AnimatePresence>
            {crumb && (
              <motion.div
                key={crumb.id}
                initial={{ opacity: 0.9, scale: 0.4 }}
                animate={{ opacity: 0, scale: 2.1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
                style={{ left: `${crumb.x}%`, top: `${crumb.y}%` }}
                className="pointer-events-none absolute z-10 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#F4C553] bg-[#F4C553]/25"
              />
            )}
          </AnimatePresence>

          {/* ==============================================================
              THE THREE LIVING BUDDIES (Roam / Peek / Spotlight)
              ============================================================== */}
          {(['buggy', 'lumo', 'pip'] as BuddyId[]).map((id) => {
            const profile = BUDDIES[id];
            const d = getBuddyDisplay(id);
            const isHovered = hoveredBuddy === id;
            const shadowMotionClass =
              d.motionClass === 'animate-buddy-float'
                ? 'animate-shadow-float'
                : d.motionClass === 'animate-buddy-hop'
                  ? 'animate-shadow-hop'
                  : d.motionClass === 'animate-buddy-waddle'
                    ? 'animate-shadow-waddle'
                    : d.motionClass === 'animate-buddy-react'
                      ? 'animate-shadow-react'
                      : 'animate-shadow-breathe';

            return (
              <div
                key={id}
                ref={(el) => {
                  buddyNodeRefs.current[id] = el;
                }}
                style={{
                  left: `${d.x}%`,
                  top: `${d.y}%`,
                  zIndex: d.zIndex,
                  opacity: d.opacity,
                  transform: `translate(-50%, -50%) scale(${d.scale}) rotate(${d.rotate}deg)`,
                  transition: d.smoothTransition
                    ? 'left 0.55s cubic-bezier(0.22, 1, 0.36, 1), top 0.55s cubic-bezier(0.22, 1, 0.36, 1), transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease'
                    : 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease',
                }}
                className="absolute will-change-[left,top,transform]"
              >
                {/* Idle & Peeking Speech Bubble */}
                <AnimatePresence>
                  {d.bubble && (
                    <motion.div
                      key={`${id}-${d.bubble}`}
                      initial={{ opacity: 0, y: 6, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.94 }}
                      transition={{ duration: 0.2 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        openBuddyChat({ buddyId: id });
                      }}
                      className="pointer-events-auto absolute bottom-[calc(100%+8px)] left-1/2 z-50 w-max max-w-[215px] -translate-x-1/2 rounded-2xl border bg-white px-3 py-1.5 text-center text-[11px] font-semibold leading-snug text-[#2B2520] shadow-[0_10px_22px_-10px_rgba(43,37,32,0.24)] sm:max-w-[240px] sm:text-xs"
                      style={{ borderColor: profile.borderColor }}
                    >
                      <span>{d.bubble}</span>
                      <span
                        className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b border-r bg-white"
                        style={{ borderColor: profile.borderColor }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  type="button"
                  onClick={(e) => handleBuddyClick(e, id)}
                  onMouseEnter={() => {
                    hoveredBuddyRef.current = id;
                    setHoveredBuddy(id);
                  }}
                  onMouseLeave={() => {
                    hoveredBuddyRef.current = null;
                    setHoveredBuddy(null);
                  }}
                  aria-label={`${profile.name} (${profile.titleKo})`}
                  className="group relative flex flex-col items-center rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[#7A9E7E]/60"
                >
                  {/* Spotlight / Firefly Ambient Glow Aura */}
                  {(id === 'lumo' || (stageMode === 'responding' && agentReply?.buddyId === id)) && (
                    <span
                      aria-hidden="true"
                      className="animate-lumo-aura pointer-events-none absolute inset-0 -m-4 rounded-full blur-2xl"
                      style={{
                        background: `radial-gradient(circle, ${profile.color}55 0%, ${profile.color}18 55%, transparent 75%)`,
                      }}
                    />
                  )}

                  {/* Motion-Synchronized Oval Ground Contact Shadow */}
                  <span
                    aria-hidden="true"
                    className={`buddy-ground-shadow pointer-events-none absolute bottom-[18px] left-1/2 h-3.5 rounded-full blur-[2px] ${
                      id === 'lumo' ? 'w-12 sm:w-14' : 'w-14 sm:w-20'
                    } ${shadowMotionClass}`}
                  />

                  <div
                    className={`relative transition-transform duration-200 group-hover:scale-110 ${d.motionClass}`}
                  >
                    {/* Lumo Dedicated Warm Tail Firefly Glow */}
                    {id === 'lumo' && (
                      <span
                        aria-hidden="true"
                        className={`animate-lumo-tail-glow pointer-events-none absolute bottom-1.5 h-8 w-8 rounded-full blur-md sm:bottom-2.5 sm:h-11 sm:w-11 ${
                          d.flip ? 'right-1 sm:right-2' : 'left-1 sm:left-2'
                        }`}
                        style={{
                          background:
                            'radial-gradient(circle, rgba(255, 245, 190, 0.95) 0%, rgba(244, 197, 83, 0.65) 48%, transparent 74%)',
                        }}
                      />
                    )}
                    <img
                      src={d.sprite}
                      alt={profile.name}
                      draggable={false}
                      style={{
                        transform: d.flip ? 'scaleX(-1)' : 'scaleX(1)',
                        filter:
                          id === 'lumo'
                            ? 'drop-shadow(0 6px 10px rgba(64, 48, 34, 0.14)) drop-shadow(0 0 10px rgba(244, 197, 83, 0.42))'
                            : 'drop-shadow(0 7px 11px rgba(64, 48, 34, 0.16))',
                      }}
                      className="relative h-[76px] w-[76px] object-contain sm:h-28 sm:w-28"
                    />
                  </div>

                  {/* Character Name Pill */}
                  <span
                    className="mt-0.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold shadow-2xs transition-colors"
                    style={{
                      backgroundColor:
                        isHovered || (stageMode === 'responding' && agentReply?.buddyId === id)
                          ? profile.color
                          : '#FFFFFF',
                      borderColor: profile.borderColor,
                      color:
                        isHovered || (stageMode === 'responding' && agentReply?.buddyId === id)
                          ? '#FFFFFF'
                          : profile.colorDeep,
                    }}
                  >
                    <span>{profile.name}</span>
                  </span>
                </button>
              </div>
            );
          })}

          {/* ==============================================================
              SPOTLIGHT RESPONSE / THINKING SKELETON SPEECH BUBBLE (State 3)
              ============================================================== */}
          <AnimatePresence mode="wait">
            {stageMode === 'responding' && thinking && (
              <motion.div
                key={`thinking-${activeThinkingBuddy.id}`}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative z-40 mx-3 mb-2.5 mt-auto rounded-3xl border-2 bg-white/96 p-4 shadow-[0_20px_44px_-18px_rgba(43,37,32,0.24)] backdrop-blur-md sm:mx-0 sm:mb-4 sm:ml-[34%] sm:mr-[17%] sm:self-end sm:p-5"
                style={{ borderColor: activeThinkingBuddy.borderColor }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: activeThinkingBuddy.color }}
                    >
                      {activeThinkingBuddy.name} · 생각 중
                    </span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full"
                        style={{ backgroundColor: activeThinkingBuddy.color, animationDelay: '0ms' }}
                      />
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full"
                        style={{ backgroundColor: activeThinkingBuddy.color, animationDelay: '140ms' }}
                      />
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full"
                        style={{ backgroundColor: activeThinkingBuddy.color, animationDelay: '280ms' }}
                      />
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={stopStreaming}
                    aria-label="응답 중지"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-2.5 py-1 text-[11px] font-semibold text-[#B84734] transition-colors hover:bg-[#E06D53] hover:text-white"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" />
                    <span>중지</span>
                  </button>
                </div>

                <p
                  className="mt-2.5 font-display text-sm font-bold"
                  style={{ color: activeThinkingBuddy.colorDeep }}
                >
                  {activeThinkingBuddy.thinkingLines[thinkingStep % activeThinkingBuddy.thinkingLines.length]}
                </p>

                {/* Warm Cozy Skeleton Lines (reduces perceived TTFT wait!) */}
                <div className="mt-3 space-y-2" aria-label="답변 생성 중">
                  <div className="h-2.5 w-[92%] animate-pulse rounded-full bg-[#EFE7DA]" />
                  <div className="h-2.5 w-[76%] animate-pulse rounded-full bg-[#F4EFE6]" />
                  <div className="h-2.5 w-[54%] animate-pulse rounded-full bg-[#EFE7DA]" />
                </div>
              </motion.div>
            )}

            {stageMode === 'responding' && agentReply && spotlightBuddy && !thinking && (
              <motion.div
                key={`reply-${agentReply.buddyId}`}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative z-40 mx-3 mb-2.5 mt-auto flex max-h-[250px] cursor-auto select-text flex-col rounded-3xl border-2 bg-white/96 p-3.5 shadow-[0_20px_44px_-18px_rgba(43,37,32,0.28)] backdrop-blur-md sm:mx-0 sm:mb-4 sm:ml-[34%] sm:mr-[17%] sm:max-h-[340px] sm:self-end sm:p-5 lg:max-h-[380px]"
                style={{ borderColor: spotlightBuddy.borderColor }}
              >
                <div className="flex shrink-0 items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: spotlightBuddy.color }}
                    >
                      {spotlightBuddy.name} · {spotlightBuddy.titleKo}
                    </span>
                    <span className="font-mono text-[10px] text-[#8C7E71]">
                      {agentReply.route.reason}
                    </span>
                    {activeTurnNumber >= 2 && previousBuddyId && previousBuddyId !== agentReply.buddyId && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: spotlightBuddy.softBg,
                          borderColor: spotlightBuddy.borderColor,
                          color: spotlightBuddy.colorDeep,
                        }}
                      >
                        <span>{previousBuddyId} → {agentReply.buddyId} 이어받기</span>
                      </span>
                    )}
                    {activeTurnNumber >= 2 && (!previousBuddyId || previousBuddyId === agentReply.buddyId) && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#E5DACB] bg-[#FAF8F3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#6E6257]">
                        {activeTurnNumber}턴 이어가는 중
                      </span>
                    )}
                    {activeTurnNumber < 2 && agentReply.route.matchedKeywords.length > 0 && (
                      <span className="hidden rounded-full bg-[#FAF8F3] px-2 py-0.5 font-mono text-[10px] text-[#6E6257] sm:inline">
                        #{agentReply.route.matchedKeywords[0]}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={resetToIdle}
                    aria-label="대화 초기화 및 닫기"
                    title="대화 초기화 및 닫기"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#8C7E71] hover:bg-[#F4EFE6] hover:text-[#2B2520]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {submittedQuestion.trim().length > 0 && (
                  <p className="mt-1.5 shrink-0 truncate rounded-lg bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-medium text-[#6E6257]">
                    <span className="mr-1 font-mono font-bold text-[#8C7E71]">Q.</span>
                    {submittedQuestion}
                  </p>
                )}

                <p
                  className="mt-1.5 shrink-0 font-display text-sm font-extrabold sm:text-base"
                  style={{ color: spotlightBuddy.colorDeep }}
                >
                  “{agentReply.leadLine}”
                </p>

                <div className="mt-1.5 min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain pr-1.5 [overflow-anchor:none]">
                  <BuddyMessageText
                    text={agentReply.answer}
                    className="text-xs leading-relaxed text-[#3A322C] sm:text-sm"
                  />
                  {agentReply.citations && agentReply.citations.length > 0 && (
                    <div className="space-y-1 border-t border-[#F1EAE0] pt-2">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5B8A68]">
                        RAG 참고 근거
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {agentReply.citations.map((c) => (
                          <Link
                            key={`${c.to}-${c.section}`}
                            to={c.to}
                            className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#CEE0D0] bg-[#EEF4EF]/85 px-2.5 py-0.5 text-[11px] font-medium text-[#3E5D42] transition-colors hover:border-[#5B8A68] hover:bg-white"
                          >
                            <span className="truncate">{c.title}</span>
                            <span className="text-[#8C7E71]">›</span>
                            <span className="truncate font-semibold">{c.section}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {agentReply.links && agentReply.links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {agentReply.links.map((item) => (
                        <Link
                          key={item.to}
                          to={item.to}
                          className="inline-flex items-center gap-1 rounded-full border border-[#E5DACB] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-semibold text-[#2B2520] transition-colors hover:border-[#7A9E7E] hover:bg-white sm:px-3 sm:text-xs"
                        >
                          <span>{item.label}</span>
                          <ArrowRight className="h-3 w-3 shrink-0" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-2.5 flex shrink-0 items-center gap-2 border-t border-[#F1EAE0] pt-2">
                  {streaming ? (
                    <button
                      type="button"
                      onClick={stopStreaming}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-3 py-1 text-xs font-semibold text-[#B84734] transition-colors hover:bg-[#E06D53] hover:text-white"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" />
                      <span>응답 중지</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const fallbackSingle: BuddyChatHandoff = {
                          question: submittedQuestion.trim(),
                          reply: {
                            buddyId: agentReply.buddyId,
                            leadLine: agentReply.leadLine,
                            answer: agentReply.answer,
                            links: agentReply.links,
                            citations: agentReply.citations,
                            model: agentReply.model,
                            source: agentReply.source,
                            queryLogId: agentReply.queryLogId,
                            feedbackToken: agentReply.feedbackToken,
                            feedback: replyFeedback ?? undefined,
                          },
                        };
                        const turnsToHandoff =
                          heroTurnsRef.current.length > 0 ? heroTurnsRef.current : [fallbackSingle];
                        openBuddyChat({
                          buddyId: agentReply.buddyId,
                          pinBuddy: false,
                          handoffTurns: turnsToHandoff,
                          handoff: turnsToHandoff[turnsToHandoff.length - 1],
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                      style={{ backgroundColor: spotlightBuddy.color }}
                    >
                      <MessageCircle className="h-3 w-3" />
                      <span>채팅으로 이어가기</span>
                    </button>
                  )}

                  {!streaming && agentReply.answer.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleCopyHeroReply()}
                      aria-label="답변 복사"
                      title="답변 복사"
                      className="inline-flex items-center gap-1 rounded-full border border-[#E5DACB] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-semibold text-[#6E6257] transition-colors hover:border-[#2B2520] hover:text-[#2B2520]"
                    >
                      {copiedReply ? (
                        <>
                          <Check className="h-3 w-3 text-[#4F7253]" />
                          <span className="text-[#4F7253]">복사됨</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span className="hidden sm:inline">복사</span>
                        </>
                      )}
                    </button>
                  )}

                  {agentReply.source === 'rag-api' &&
                    agentReply.queryLogId &&
                    agentReply.feedbackToken && (
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          disabled={feedbackSubmitting}
                          onClick={() => void handleHeroFeedback('UP')}
                          aria-label="도움이 되었어요"
                          title="도움이 되었어요"
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                            replyFeedback === 'UP'
                              ? 'border-[#7A9E7E] bg-[#EEF4EF] text-[#4F7253]'
                              : 'border-[#E5DACB] bg-[#FAF8F3] text-[#6E6257] hover:border-[#7A9E7E] hover:text-[#4F7253]'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={feedbackSubmitting}
                          onClick={() => void handleHeroFeedback('DOWN')}
                          aria-label="아쉬워요"
                          title="아쉬워요"
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                            replyFeedback === 'DOWN'
                              ? 'border-[#E06D53] bg-[#FCEEE9] text-[#B84734]'
                              : 'border-[#E5DACB] bg-[#FAF8F3] text-[#6E6257] hover:border-[#E06D53] hover:text-[#B84734]'
                          }`}
                        >
                          <ThumbsDown className="h-3 w-3" />
                        </button>
                        {replyFeedback && (
                          <span className="text-[11px] font-medium text-[#8C7E71]">
                            {replyFeedback === 'UP' ? '피드백 감사해요!' : '기록해 둘게요!'}
                          </span>
                        )}
                      </div>
                    )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ==============================================================
              CENTERED PROMPT INPUT CARD (Anchored at Bottom of Hero Stage!)
              Focus/Typing triggers the "빼꼼!" huddle directly above this bar!
              ============================================================== */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-40 mx-auto mb-3.5 w-[calc(100%-1.5rem)] max-w-3xl sm:mb-6 sm:w-[calc(100%-2rem)]"
          >
            <form
              onSubmit={handleFormSubmit}
              className={`flex items-center gap-2 rounded-2xl border-2 bg-white/98 p-1.5 pl-3.5 shadow-[0_18px_40px_-16px_rgba(43,37,32,0.22)] backdrop-blur-md transition-all sm:rounded-3xl sm:p-2 sm:pl-4 ${
                isInputFocused
                  ? 'border-[#7A9E7E] shadow-[0_18px_44px_-14px_rgba(122,158,126,0.34)]'
                  : 'border-[#E5DACB]'
              }`}
            >
              <Sparkles
                className="h-4 w-4 shrink-0 transition-colors"
                style={{
                  color: liveRoute ? BUDDIES[liveRoute.buddyId].color : '#F4C553',
                }}
              />
              <input
                ref={inputRef}
                type="text"
                maxLength={500}
                value={question}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (stageMode === 'idle') setStageMode('peeking');
                }}
                placeholder={
                  stageMode === 'responding' && heroTurns.length > 0
                    ? isMobile
                      ? '이어서 물어보세요 (더 자세히, 3줄 요약...)'
                      : '방금 답변에 이어서 물어보세요 — 예: 더 자세히 알려줘, 3줄로 요약해줘...'
                    : isMobile
                      ? '대표 프로젝트, 서버 구조, 장애 해결 경험...'
                      : '무엇이든 물어보세요 — 대표 프로젝트, 사이트 운영 구조, 장애 해결 경험...'
                }
                className="min-w-0 flex-1 bg-transparent py-1.5 text-[13px] text-[#2B2520] placeholder-[#9B8E80] outline-none sm:text-sm"
              />
              {thinking || streaming ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label="응답 중지"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#E06D53] text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#B84734] sm:h-auto sm:w-auto sm:rounded-2xl sm:px-4 sm:py-2 sm:text-sm"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span className="hidden sm:inline">중지</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!question.trim()}
                  aria-label="질문하기"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-white shadow-xs transition-all hover:opacity-92 disabled:opacity-40 sm:h-auto sm:w-auto sm:rounded-2xl sm:px-4 sm:py-2 sm:text-sm"
                  style={{
                    backgroundColor: liveRoute ? BUDDIES[liveRoute.buddyId].color : '#2B2520',
                  }}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">질문하기</span>
                </button>
              )}
            </form>

            {/* Quick 1-click Demo / Follow-up Chips — dynamically switches to contextual follow-ups while conversing! */}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 sm:mt-2.5">
              {(stageMode === 'responding' && agentReply && !thinking
                ? [
                    {
                      label: '더 자세히 알려줘',
                      query: '조금 더 자세히 알려줘',
                      hintBuddy: agentReply.buddyId,
                    },
                    {
                      label: '3줄로 요약해줘',
                      query: '방금 설명한 내용 핵심만 3줄로 요약해줘',
                      hintBuddy: 'pip' as BuddyId,
                    },
                    agentReply.buddyId === 'buggy'
                      ? {
                          label: '만든 계기도 궁금해',
                          query: '이 홈랩을 직접 운영하게 된 계기가 뭐야?',
                          hintBuddy: 'lumo' as BuddyId,
                        }
                      : {
                          label: 'Docker·인프라 구조는?',
                          query: '이 사이트 Docker와 인프라 구조만 설명해줘',
                          hintBuddy: 'buggy' as BuddyId,
                        },
                  ]
                : SAMPLE_PROMPTS
              ).map((item) => {
                const b = BUDDIES[item.hintBuddy];
                return (
                  <button
                    key={item.label}
                    type="button"
                    disabled={thinking || streaming}
                    onClick={() => void runPromptSubmit(item.query)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E5DACB] bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-[#4A4038] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-white disabled:pointer-events-none disabled:opacity-50 sm:px-3"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: b.color }}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
