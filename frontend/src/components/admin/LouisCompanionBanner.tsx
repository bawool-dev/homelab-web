import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bone, Heart, Sparkles } from 'lucide-react';
import { ADMIN_BUDDY } from '../../content/buddies';

interface FloatingParticle {
  id: number;
  emoji: string;
  leftPct: number;
}

interface LouisCompanionBannerProps {
  openTodoCount: number;
  overdueTodoCount: number;
  upcomingScheduleCount: number;
  hasTodayDiary: boolean;
  todayAiQueries: number;
}

function buildContextualGreeting({
  openTodoCount,
  overdueTodoCount,
  upcomingScheduleCount,
  hasTodayDiary,
  todayAiQueries,
}: LouisCompanionBannerProps): string {
  if (overdueTodoCount > 0) {
    return `주인님 드디어 왔다~! 마감 지난 할 일 ${overdueTodoCount}개 있더라! 내가 옆에서 응원할 테니까 얼른 끝내고 간식 먹자! 🦴`;
  }
  if (!hasTodayDiary && openTodoCount > 0) {
    return `왔구나~! 나 엄청 기다렸잖아! 남은 할 일 ${openTodoCount}개랑 오늘 다이어리 얼른 끝내고 나랑 간식 먹자! 🦴`;
  }
  if (upcomingScheduleCount > 0) {
    return `주인님 왔어?! 다가오는 일정 ${upcomingScheduleCount}개 있더라~ 바빠도 나 잊지 말고 중간중간 쓰다듬어 줘야 돼! 🐾`;
  }
  if (openTodoCount > 0) {
    return `드디어 왔다~ 할 일 ${openTodoCount}개 남아있네! 내가 비서실에서 정리 도와줄 테니까 끝나면 간식 하나만... 응? 🥺🦴`;
  }
  if (todayAiQueries > 0) {
    return `오늘 방문자들이 버디들한테 ${todayAiQueries}번이나 물어봤대! 그래도 주인님 옆엔 내가 1등이지? 나랑 놀아줘~ 💕`;
  }
  return '우와 오늘 엄청 여유롭네?! 나 심심해서 꼬리 다 빠지겠어~ 쓰다듬어 주거나 간식 하나 줘! 🐾🦴';
}

export function LouisCompanionBanner(props: LouisCompanionBannerProps) {
  const [message, setMessage] = useState(() => buildContextualGreeting(props));
  const [excited, setExcited] = useState(false);
  const [snackCount, setSnackCount] = useState(0);
  const [petIdx, setPetIdx] = useState(0);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const excitedTimerRef = useRef<number | null>(null);
  const particleTimersRef = useRef<number[]>([]);
  const particleIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (excitedTimerRef.current) window.clearTimeout(excitedTimerRef.current);
      particleTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const triggerReaction = (emojis: string[], nextLine: string) => {
    setMessage(nextLine);
    setExcited(false);
    window.requestAnimationFrame(() => setExcited(true));
    if (excitedTimerRef.current) window.clearTimeout(excitedTimerRef.current);
    excitedTimerRef.current = window.setTimeout(() => setExcited(false), 760);

    const spawned: FloatingParticle[] = emojis.map((emoji, idx) => {
      particleIdRef.current += 1;
      return {
        id: particleIdRef.current,
        emoji,
        leftPct: 32 + idx * 18 + Math.round(Math.random() * 10 - 5),
      };
    });
    setParticles((prev) => [...prev, ...spawned].slice(-8));
    const timer = window.setTimeout(() => {
      const ids = new Set(spawned.map((p) => p.id));
      setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1200);
    particleTimersRef.current.push(timer);
  };

  const handlePetLouis = () => {
    const line = ADMIN_BUDDY.petLines[petIdx % ADMIN_BUDDY.petLines.length];
    setPetIdx((prev) => prev + 1);
    triggerReaction(['💕', '✨'], line);
  };

  const handleGiveSnack = () => {
    const snack = ADMIN_BUDDY.snackReactions[snackCount % ADMIN_BUDDY.snackReactions.length];
    setSnackCount((prev) => prev + 1);
    triggerReaction([snack.emoji, '✨', '💕'], snack.line);
  };

  return (
    <section
      aria-label="관리자 전용 마스코트 루이"
      className="relative overflow-hidden rounded-3xl border border-[#D6D1EC] bg-gradient-to-r from-[#F3F0FB] via-[#FAF8F3] to-[#FEF7E8] p-4 shadow-[0_14px_34px_-22px_rgba(86,78,133,0.35)] sm:p-5"
    >
      {/* Subtle decorative warm lavender glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 -top-10 h-40 w-40 rounded-full bg-[#D6D1EC]/35 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 right-10 h-36 w-36 rounded-full bg-[#F5DF9F]/30 blur-2xl"
      />

      <div className="relative flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
          {/* Interactive animated Louis sprite */}
          <button
            type="button"
            onClick={handlePetLouis}
            aria-label="루이 쓰다듬기"
            title="클릭해서 루이 쓰다듬기!"
            className="group relative flex h-24 w-24 shrink-0 cursor-pointer items-end justify-center rounded-2xl border border-[#E2DCF3] bg-white/80 p-2 shadow-2xs transition-colors hover:border-[#7D76A8] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7D76A8]"
          >
            {/* Floating heart/snack particles */}
            {particles.map((p) => (
              <span
                key={p.id}
                aria-hidden="true"
                style={{ left: `${p.leftPct}%` }}
                className="animate-louis-float-up pointer-events-none absolute top-1 z-20 text-base"
              >
                {p.emoji}
              </span>
            ))}

            {/* Soft animated shadow beneath paws */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-1.5 left-1/2 h-2.5 w-14 -translate-x-1/2 rounded-full bg-[#564E85]/18 blur-[2px] ${
                excited ? 'animate-shadow-hop' : 'animate-shadow-breathe'
              }`}
            />

            <img
              src={ADMIN_BUDDY.sprites.main}
              alt={ADMIN_BUDDY.displayName}
              draggable={false}
              className={`relative z-10 h-[82px] w-auto object-contain drop-shadow-[0_4px_8px_rgba(86,78,133,0.18)] transition-transform group-hover:scale-105 ${
                excited ? 'animate-louis-excited' : 'animate-louis-breathe'
              }`}
            />
          </button>

          {/* Louis name badge + speech bubble */}
          <div className="space-y-1.5 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#7D76A8] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-2xs">
                <Sparkles className="h-3 w-3" />
                <span>{ADMIN_BUDDY.displayName}</span>
              </span>
              <span className="text-[11px] font-semibold text-[#564E85]">
                {ADMIN_BUDDY.titleKo}
              </span>
              {snackCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#F5DF9F] bg-[#FEF7E2] px-2 py-0.5 font-mono text-[10px] font-bold text-[#B37B12]">
                  🦴 오늘 간식 {snackCount}개
                </span>
              )}
            </div>

            <div className="relative rounded-2xl border border-[#E2DCF3] bg-white/95 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#3A322C] shadow-2xs sm:max-w-xl sm:text-[13px]">
              “{message}”
            </div>
          </div>
        </div>

        {/* Interactive actions: Pet / Snack / Go to Louis Assistant */}
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 sm:flex-col sm:items-end">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePetLouis}
              className="inline-flex items-center gap-1 rounded-full border border-[#D6D1EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#564E85] shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#7D76A8] hover:bg-[#F1EFF9]"
            >
              <Heart className="h-3.5 w-3.5 text-[#E06D53]" />
              <span>쓰다듬기</span>
            </button>
            <button
              type="button"
              onClick={handleGiveSnack}
              className="inline-flex items-center gap-1 rounded-full border border-[#F3DFAB] bg-[#FEF7E2] px-3 py-1.5 text-xs font-semibold text-[#9E6B0E] shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#E5B84B] hover:bg-[#FBEEC8]"
            >
              <Bone className="h-3.5 w-3.5 text-[#C98718]" />
              <span>간식 주기</span>
            </button>
          </div>
          <Link
            to="/admin/assistant"
            className="inline-flex items-center gap-1 rounded-full bg-[#564E85] px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#433C6C]"
          >
            <span>루이 비서실 가기</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
