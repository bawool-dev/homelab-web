import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cpu,
  Eye,
  FilePlus2,
  FileText,
  FolderPlus,
  MessageSquareText,
  Pencil,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { DashboardData, DiaryMood } from '../../types/api';
import { BUDDIES, type BuddyId } from '../../content/buddies';
import { LouisCompanionBanner } from '../../components/admin/LouisCompanionBanner';
import { BuddyMessageText } from '../../components/common/BuddyMessageText';
import { PageMeta } from '../../components/common/PageMeta';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { useGentleWheelScroll } from '../../hooks/useGentleWheelScroll';
import { formatDate } from '../../utils/format';

const DIARY_MOOD_LABEL: Record<DiaryMood, string> = {
  GREAT: '✨ 최고',
  GOOD: '🌿 좋음',
  CALM: '☕ 차분',
  TIRED: '🌙 피곤',
  STRESSED: '🔥 바쁨',
};

const QUERIES_PER_PAGE = 8;

function isBuddyId(value: string): value is BuddyId {
  return value === 'buggy' || value === 'lumo' || value === 'pip';
}

function formatDateTimeShort(iso: string): string {
  if (!iso) return '-';
  return iso.replace('T', ' ').slice(5, 16);
}

function formatModelShortName(raw: string): string {
  if (!raw) return '-';
  const lastSegment = raw.includes('/') ? raw.slice(raw.lastIndexOf('/') + 1) : raw;
  return lastSegment.replace(/^hf:/i, '').replace(/\.gguf$/i, '');
}

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedbackFilter, setFeedbackFilter] = useState<'ALL' | 'DOWN' | 'UP'>('ALL');
  const [modelFilter, setModelFilter] = useState<string>('ALL');
  const [queryPage, setQueryPage] = useState<number>(1);
  const [expandedQueryId, setExpandedQueryId] = useState<number | null>(null);
  const [expandedAnswerEl, setExpandedAnswerEl] = useState<HTMLDivElement | null>(null);

  useGentleWheelScroll(expandedAnswerEl, 0.4, 42);

  const load = () => {
    setLoading(true);
    setError(null);
    adminApi
      .getDashboard()
      .then(setData)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingView />;
  if (error || !data) return <ErrorView message={error || '대시보드 정보를 불러올 수 없습니다.'} onRetry={load} />;

  const totalViews = data.visitorStats.totalPostViews + data.visitorStats.totalProjectViews;
  const ai = data.aiAnalytics;
  const personal = data.personalToday;
  const quotaPct = Math.min(
    100,
    Math.round((ai.todayVisitorCalls / Math.max(1, ai.dailyLimitGlobal)) * 100),
  );
  const totalBuddyCalls = ai.buddyStats.reduce((sum, item) => sum + item.count, 0);

  const statCards = [
    {
      label: '발행 게시글',
      value: data.counts.publishedPosts,
      sub: `초안 ${data.counts.draftPosts}건`,
      to: '/admin/posts',
      softBg: BUDDIES.buggy.softBg,
      deep: BUDDIES.buggy.colorDeep,
      tag: 'IT Lab',
    },
    {
      label: '공개 프로젝트',
      value: data.counts.visibleProjects,
      sub: `전체 ${data.counts.totalProjects}건`,
      to: '/admin/projects',
      softBg: BUDDIES.pip.softBg,
      deep: BUDDIES.pip.colorDeep,
      tag: 'Projects',
    },
    {
      label: '누적 콘텐츠 조회',
      value: totalViews,
      sub: `글 ${data.visitorStats.totalPostViews} · 프로젝트 ${data.visitorStats.totalProjectViews}`,
      to: '/admin/posts',
      softBg: BUDDIES.lumo.softBg,
      deep: BUDDIES.lumo.colorDeep,
      tag: 'Views',
    },
    {
      label: 'AI 누적 질문',
      value: ai.totalQueries,
      sub: `오늘 ${ai.todayTotalQueries}건 (방문 IP ${ai.todayUniqueIps})`,
      to: '/admin',
      softBg: '#F4EFE6',
      deep: '#4A4038',
      tag: ai.enabled ? 'AI Live' : 'AI Off',
    },
  ];

  return (
    <div className="space-y-6">
      <PageMeta title="관리자 대시보드" />

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#8C7E71]">
            Studio Control Tower
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
            관리자 대시보드
          </h1>
          <p className="mt-0.5 text-xs text-[#6E6257]">
            콘텐츠 현황, 방문자 인기 글, 로컬 AI 한도·모델별 속도 비교와 최근 질문을 한눈에 확인합니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/posts/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-4 py-2 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#5B8A68]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            새 게시글
          </Link>
          <Link
            to="/admin/projects/new"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#E06D53] hover:text-[#B84734]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            새 프로젝트
          </Link>
        </div>
      </div>

      {/* Louis (루이) Interactive Private Studio Companion */}
      <LouisCompanionBanner
        openTodoCount={personal.openTodoCount}
        overdueTodoCount={personal.overdueTodoCount}
        upcomingScheduleCount={personal.upcomingScheduleCount}
        hasTodayDiary={personal.todayDiaryWritten}
        todayAiQueries={ai.todayTotalQueries}
      />

      {/* 1. 집계 카드 4개 */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="cozy-card flex flex-col justify-between rounded-3xl p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#62574D]">{card.label}</p>
              <span
                className="rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                style={{ backgroundColor: card.softBg, color: card.deep }}
              >
                {card.tag}
              </span>
            </div>
            <p className="mt-3 font-mono text-3xl font-extrabold tracking-tight text-[#2B2520]">
              {card.value.toLocaleString()}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#8C7E71]">{card.sub}</p>
          </Link>
        ))}
      </div>

      {/* 1.5 개인 스튜디오 오늘 요약 (M6: 다이어리 · 향후 7일 일정 · 미완료 TODO) */}
      <section className="overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD3] bg-[#F4EFE6]/60 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="h-4 w-4 text-[#C78F1C]" />
            <h2 className="text-sm font-bold text-[#2B2520]">오늘의 개인 스튜디오</h2>
            <span className="rounded-full border border-[#E2D6C5] bg-white px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#7A6E63]">
              {personal.today}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            {personal.overdueTodoCount > 0 && (
              <span className="rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-2.5 py-0.5 text-[#B84734]">
                지연 TODO {personal.overdueTodoCount}건
              </span>
            )}
            {personal.dueTodayTodoCount > 0 && (
              <span className="rounded-full border border-[#EAD59B] bg-[#FBF4E2] px-2.5 py-0.5 text-[#8E6914]">
                오늘 마감 {personal.dueTodayTodoCount}건
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#EFE7DA] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {/* 오늘 다이어리 */}
          <div className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F7253]">
                  <BookOpen className="h-3.5 w-3.5" />
                  오늘의 다이어리
                </span>
                <div className="flex items-center gap-1.5">
                  {personal.todayDiaryMood && (
                    <span className="rounded-full bg-[#FBF4E2] px-2 py-0.5 text-[10px] font-semibold text-[#8E6914]">
                      {DIARY_MOOD_LABEL[personal.todayDiaryMood]}
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      personal.todayDiaryWritten
                        ? 'bg-[#EEF4EF] text-[#3F6B46]'
                        : 'bg-[#F4EFE6] text-[#8C7E71]'
                    }`}
                  >
                    {personal.todayDiaryWritten ? '작성 완료' : '미작성'}
                  </span>
                </div>
              </div>
              {personal.todayDiaryWritten ? (
                <p className="mt-3 line-clamp-2 text-sm font-bold text-[#2B2520]">
                  {personal.todayDiaryTitle}
                </p>
              ) : (
                <p className="mt-3 text-xs leading-relaxed text-[#7A6E63]">
                  오늘의 개발 기록이나 짧은 회고를 남겨 두세요.
                </p>
              )}
            </div>
            <Link
              to="/admin/diary"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#4F7253] hover:text-[#2B2520]"
            >
              <span>{personal.todayDiaryWritten ? '다이어리 보기' : '오늘 기록 쓰기'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* 향후 7일 일정 */}
          <div className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B37B12]">
                  <CalendarDays className="h-3.5 w-3.5" />
                  향후 7일 일정
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#8C7E71]">
                  총 {personal.upcomingScheduleCount}건
                </span>
              </div>
              {personal.upcomingSchedules.length === 0 ? (
                <p className="mt-3 text-xs text-[#8C7E71]">예정된 일정이 없습니다.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {personal.upcomingSchedules.map((sch) => (
                    <li key={sch.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-[#2B2520]">{sch.title}</span>
                      <span className="shrink-0 font-mono text-[10.5px] text-[#8C7E71]">
                        {sch.allDay ? sch.startAt.slice(5, 10) : sch.startAt.replace('T', ' ').slice(5, 16)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link
              to="/admin/schedule"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#B37B12] hover:text-[#2B2520]"
            >
              <span>일정 캘린더 열기</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* 진행 중 TODO */}
          <div className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B84734]">
                  <CheckSquare className="h-3.5 w-3.5" />
                  진행 중 할 일
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#8C7E71]">
                  총 {personal.openTodoCount}건
                </span>
              </div>
              {personal.topOpenTodos.length === 0 ? (
                <p className="mt-3 text-xs text-[#8C7E71]">남은 할 일이 모두 완료되었습니다!</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {personal.topOpenTodos.map((todo) => (
                    <li key={todo.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-[#2B2520]">{todo.title}</span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          todo.dueDate && todo.dueDate < personal.today
                            ? 'bg-[#FCEEE9] text-[#B84734]'
                            : todo.priority === 'HIGH'
                              ? 'bg-[#FBF4E2] text-[#8E6914]'
                              : 'bg-[#F4EFE6] text-[#7A6E63]'
                        }`}
                      >
                        {todo.dueDate ? todo.dueDate.slice(5) : todo.priority}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link
              to="/admin/todos"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#B84734] hover:text-[#2B2520]"
            >
              <span>할 일 목록 관리</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 2. 로컬 AI 한도 · 버디별 호출 비중 · 모델별 비교 */}
      <section className="overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD3] bg-[#F4EFE6]/60 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-4 w-4 text-[#4F7253]" />
            <h2 className="text-sm font-bold text-[#2B2520]">AI Buddies 운영 · 한도 · 모델별 비교</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span
              title={ai.currentModel}
              className={`max-w-[240px] truncate rounded-full border px-2.5 py-0.5 font-semibold sm:max-w-[320px] ${
                ai.enabled
                  ? 'border-[#CEE0D0] bg-[#EEF4EF] text-[#4F7253]'
                  : 'border-[#E2D6C5] bg-white text-[#8C7E71]'
              }`}
            >
              {ai.enabled
                ? `LIVE · ${formatModelShortName(ai.currentModel)}`
                : `OFF · ${formatModelShortName(ai.currentModel)}`}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#F5DF9F] bg-[#FEF7E2] px-2.5 py-0.5 font-semibold text-[#B37B12]">
              <ShieldCheck className="h-3 w-3" />
              관리자 무제한 · IP당 {ai.dailyLimitPerIp}/일
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
          {/* 일일 한도 & 버디별 호출 비중 */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-[#E8DFD3] bg-[#FAF8F3] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#4A4038]">오늘 방문자 일일 한도</span>
                <span className="font-mono font-bold text-[#2B2520]">
                  {ai.todayVisitorCalls} / {ai.dailyLimitGlobal} ({quotaPct}%)
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EFE7DA]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${quotaPct}%`,
                    backgroundColor: quotaPct >= 85 ? '#E06D53' : '#5B8A68',
                  }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#8C7E71]">
                <span>고유 IP: {ai.todayUniqueIps}</span>
                <span>한도 차단: {ai.rateLimitedCount}건 · 오류: {ai.errorCount}건</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE7DA] pt-2 font-mono text-[11px]">
                <span className="text-[#6E6257]">누적 답변 평가</span>
                <span className="inline-flex items-center gap-2.5 font-semibold">
                  <span className="inline-flex items-center gap-1 text-[#4F7253]">
                    <ThumbsUp className="h-3 w-3" /> {ai.totalThumbsUp}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#B84734]">
                    <ThumbsDown className="h-3 w-3" /> {ai.totalThumbsDown}
                  </span>
                  {ai.totalThumbsUp + ai.totalThumbsDown > 0 && (
                    <span className="rounded-full bg-[#EEF4EF] px-2 py-0.5 text-[10px] text-[#4F7253]">
                      만족도 {Math.round((ai.totalThumbsUp / (ai.totalThumbsUp + ai.totalThumbsDown)) * 100)}%
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#4A4038]">버디별 호출 비중</p>
              {ai.buddyStats.map((stat) => {
                const profile = isBuddyId(stat.buddyId) ? BUDDIES[stat.buddyId] : BUDDIES.buggy;
                const pct = totalBuddyCalls > 0 ? Math.round((stat.count / totalBuddyCalls) * 100) : 0;
                return (
                  <div key={stat.buddyId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#2B2520]">
                        <img
                          src={profile.sprites.avatar}
                          alt={profile.name}
                          className="h-5 w-5 rounded-full"
                          draggable={false}
                        />
                        {profile.name}
                        <span className="text-[11px] font-normal text-[#8C7E71]">{profile.titleKo}</span>
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#4A4038]">
                        {stat.count}회 ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4EFE6]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: profile.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 모델별 성능 비교 (Qwen vs Gemma 교체 시 누적 비교) */}
          <div className="lg:col-span-7">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A4038]">
                <Activity className="h-3.5 w-3.5 text-[#5B8A68]" />
                모델별 성능·안정성 비교 (재시작 후에도 DB 누적 유지)
              </p>
            </div>

            {ai.modelStats.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D5C7B6] bg-[#FAF8F3] px-4 py-10 text-center text-xs text-[#8C7E71]">
                아직 AI 질의 기록이 없습니다. 로컬 LLM 연결 후 Qwen · Gemma 모델별 평균 응답 속도가 여기에 누적 비교됩니다.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#E8DFD3]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E8DFD3] bg-[#F4EFE6]/70 text-[#6E6257]">
                      <th className="px-4 py-2.5 font-semibold">모델명</th>
                      <th className="px-3 py-2.5 text-right font-semibold">총 호출</th>
                      <th className="px-3 py-2.5 text-right font-semibold">성공</th>
                      <th className="px-3 py-2.5 text-right font-semibold">오류/차단</th>
                      <th className="px-3 py-2.5 text-right font-semibold">만족도 (👍/👎)</th>
                      <th className="px-4 py-2.5 text-right font-semibold">평균 응답</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EAE0]">
                    {ai.modelStats.map((m) => {
                      const rated = m.thumbsUpCount + m.thumbsDownCount;
                      const satPct = rated > 0 ? Math.round((m.thumbsUpCount / rated) * 100) : null;
                      return (
                        <tr key={m.modelName} className="hover:bg-[#FAF8F3]/80">
                          <td
                            title={m.modelName}
                            className="max-w-[220px] truncate px-4 py-2.5 font-mono font-semibold text-[#2B2520]"
                          >
                            <span>{formatModelShortName(m.modelName)}</span>
                            {m.modelName === ai.currentModel && (
                              <span className="ml-2 rounded-full bg-[#EEF4EF] px-2 py-0.5 text-[10px] text-[#4F7253]">
                                현재
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-[#2B2520]">{m.totalCalls}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-[#4F7253]">{m.successCalls}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-[#B84734]">{m.errorCalls}</td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            {rated === 0 ? (
                              <span className="text-[#9B8E80]">-</span>
                            ) : (
                              <span className="inline-flex items-center justify-end gap-1.5">
                                <span className="text-[#4F7253]">👍{m.thumbsUpCount}</span>
                                <span className="text-[#B84734]">👎{m.thumbsDownCount}</span>
                                <span className="rounded-full bg-[#F4EFE6] px-1.5 py-0.5 text-[10px] font-bold text-[#2B2520]">
                                  {satPct}%
                                </span>
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-[#2B2520]">
                            {m.avgLatencyMs >= 1000
                              ? `${(m.avgLatencyMs / 1000).toFixed(2)}s`
                              : `${m.avgLatencyMs}ms`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. 방문자 인기 콘텐츠 Top 5 (IT Lab 글 / Projects) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
          <div className="flex items-center justify-between border-b border-[#E8DFD3] bg-[#F4EFE6]/60 px-6 py-3.5">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#4F7253]" />
              <h2 className="text-sm font-bold text-[#2B2520]">많이 본 IT Lab 글 Top 5</h2>
            </div>
            <span className="font-mono text-[11px] text-[#8C7E71]">
              총 {data.visitorStats.totalPostViews.toLocaleString()}회
            </span>
          </div>
          {data.visitorStats.topPosts.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-[#8C7E71]">발행된 게시글이 없습니다.</p>
          ) : (
            <div className="divide-y divide-[#F1EAE0]">
              {data.visitorStats.topPosts.map((post, idx) => (
                <div
                  key={post.id}
                  className="flex items-center justify-between gap-3 px-6 py-3 text-xs hover:bg-[#FAF8F3]/80"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono font-bold text-[#8C7E71]">0{idx + 1}</span>
                    <Link
                      to={`/lab/${post.slug}`}
                      className="truncate font-semibold text-[#2B2520] hover:text-[#4F7253] hover:underline"
                    >
                      {post.title}
                    </Link>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-[#EEF4EF] px-2 py-0.5 text-[10px] font-semibold text-[#4F7253]">
                      {post.categoryOrType}
                    </span>
                    <span className="font-mono font-bold text-[#2B2520]">
                      {post.viewCount.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
          <div className="flex items-center justify-between border-b border-[#E8DFD3] bg-[#F4EFE6]/60 px-6 py-3.5">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#E06D53]" />
              <h2 className="text-sm font-bold text-[#2B2520]">많이 본 Projects Top 5</h2>
            </div>
            <span className="font-mono text-[11px] text-[#8C7E71]">
              총 {data.visitorStats.totalProjectViews.toLocaleString()}회
            </span>
          </div>
          {data.visitorStats.topProjects.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-[#8C7E71]">공개된 프로젝트가 없습니다.</p>
          ) : (
            <div className="divide-y divide-[#F1EAE0]">
              {data.visitorStats.topProjects.map((proj, idx) => (
                <div
                  key={proj.id}
                  className="flex items-center justify-between gap-3 px-6 py-3 text-xs hover:bg-[#FAF8F3]/80"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono font-bold text-[#8C7E71]">0{idx + 1}</span>
                    <Link
                      to={`/projects/${proj.slug}`}
                      className="truncate font-semibold text-[#2B2520] hover:text-[#B84734] hover:underline"
                    >
                      {proj.title}
                    </Link>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-[#FCEEE9] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B84734]">
                      {proj.categoryOrType}
                    </span>
                    <span className="font-mono font-bold text-[#2B2520]">
                      {proj.viewCount.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 4. 최근 AI 질문 · 답변 & 피드백 평가 (최대 30건 · 모델 비교 및 RAG 튜닝용) */}
      <section className="overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8DFD3] bg-[#F4EFE6]/60 px-6 py-4">
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-[#B37B12]" />
            <div>
              <h2 className="text-sm font-bold text-[#2B2520]">
                AI 질문 · 답변 & 피드백 평가 (최대 30건 · IP 비저장)
              </h2>
              <p className="text-[11px] text-[#8C7E71]">
                행을 클릭하면 AI 답변 전문과 RAG 참고 문서를 바로 확인해 모델·RAG 품질을 비교할 수 있습니다.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-[#E2D6C5] bg-white p-0.5 text-[11px] font-semibold">
              {(
                [
                  { key: 'ALL', label: `전체 ${ai.recentQueries.length}` },
                  {
                    key: 'DOWN',
                    label: `👎 아쉬워요 ${ai.recentQueries.filter((q) => q.feedback === 'DOWN').length}`,
                  },
                  {
                    key: 'UP',
                    label: `👍 도움됨 ${ai.recentQueries.filter((q) => q.feedback === 'UP').length}`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setFeedbackFilter(tab.key);
                    setQueryPage(1);
                    setExpandedQueryId(null);
                  }}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    feedbackFilter === tab.key
                      ? 'bg-[#2B2520] text-white'
                      : 'text-[#6E6257] hover:text-[#2B2520]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {ai.modelStats.length > 1 && (
              <select
                value={modelFilter}
                onChange={(e) => {
                  setModelFilter(e.target.value);
                  setQueryPage(1);
                  setExpandedQueryId(null);
                }}
                aria-label="모델 필터"
                className="rounded-full border border-[#E2D6C5] bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#4A4038] outline-none focus:border-[#4F7253]"
              >
                <option value="ALL">모든 모델</option>
                {ai.modelStats.map((m) => (
                  <option key={m.modelName} value={m.modelName}>
                    {formatModelShortName(m.modelName)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {(() => {
          const filteredQueries = ai.recentQueries.filter((q) => {
            if (feedbackFilter === 'UP' && q.feedback !== 'UP') return false;
            if (feedbackFilter === 'DOWN' && q.feedback !== 'DOWN') return false;
            if (modelFilter !== 'ALL' && q.modelName !== modelFilter) return false;
            return true;
          });

          if (filteredQueries.length === 0) {
            return (
              <p className="px-6 py-8 text-center text-xs text-[#8C7E71]">
                {ai.recentQueries.length === 0
                  ? '아직 기록된 AI 질문이 없습니다.'
                  : '선택한 필터 조건에 해당하는 질문 기록이 없습니다.'}
              </p>
            );
          }

          const totalPages = Math.max(1, Math.ceil(filteredQueries.length / QUERIES_PER_PAGE));
          const safePage = Math.min(queryPage, totalPages);
          const startIdx = (safePage - 1) * QUERIES_PER_PAGE;
          const pagedQueries = filteredQueries.slice(startIdx, startIdx + QUERIES_PER_PAGE);
          const endIdx = Math.min(startIdx + pagedQueries.length, filteredQueries.length);
          const pageStart = Math.max(1, safePage - 2);
          const pageEnd = Math.min(totalPages, safePage + 2);
          const pageNumbers: number[] = [];
          for (let p = pageStart; p <= pageEnd; p++) {
            pageNumbers.push(p);
          }

          return (
            <>
              <div className="divide-y divide-[#F1EAE0]">
                {pagedQueries.map((q) => {
                const b = isBuddyId(q.buddyId) ? BUDDIES[q.buddyId] : BUDDIES.buggy;
                const isExpanded = expandedQueryId === q.id;
                return (
                  <div key={q.id} className="transition-colors hover:bg-[#FAF8F3]/60">
                    <button
                      type="button"
                      onClick={() => setExpandedQueryId(isExpanded ? null : q.id)}
                      className="flex w-full flex-col justify-between gap-2 px-6 py-3.5 text-left text-xs sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold text-white"
                          style={{ backgroundColor: b.color }}
                        >
                          {b.name}
                        </span>
                        <p className="truncate font-medium text-[#2B2520]" title={q.question}>
                          {q.question}
                        </p>
                        {q.adminRequest && (
                          <span className="shrink-0 rounded-full bg-[#FEF7E2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B37B12]">
                            Admin
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-[#8C7E71]">
                        {q.feedback === 'UP' && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EEF4EF] px-2 py-0.5 text-[10px] font-bold text-[#4F7253]">
                            <ThumbsUp className="h-2.5 w-2.5" /> UP
                          </span>
                        )}
                        {q.feedback === 'DOWN' && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FCEEE9] px-2 py-0.5 text-[10px] font-bold text-[#B84734]">
                            <ThumbsDown className="h-2.5 w-2.5" /> DOWN
                          </span>
                        )}
                        <span
                          title={q.modelName}
                          className="hidden max-w-[160px] truncate sm:inline"
                        >
                          {formatModelShortName(q.modelName)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            q.status === 'SUCCESS'
                              ? 'bg-[#EEF4EF] text-[#4F7253]'
                              : q.status === 'RATE_LIMITED'
                                ? 'bg-[#FEF7E2] text-[#B37B12]'
                                : 'bg-[#FCEEE9] text-[#B84734]'
                          }`}
                        >
                          {q.status}
                        </span>
                        <span>{q.latencyMs > 0 ? `${q.latencyMs}ms` : '-'}</span>
                        <span>{formatDateTimeShort(q.createdAt)}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 text-[#6E6257]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-[#8C7E71]" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="space-y-3 border-t border-[#F1EAE0] bg-[#FAF8F3]/90 px-6 py-4 text-xs">
                        <div>
                          <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8C7E71]">
                            질문 전문
                          </p>
                          <p className="mt-1 whitespace-pre-wrap font-medium text-[#2B2520]">
                            {q.question}
                          </p>
                        </div>

                        <div>
                          <p
                            title={q.modelName}
                            className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8C7E71]"
                          >
                            AI 답변 ({formatModelShortName(q.modelName)})
                          </p>
                          {q.answer ? (
                            <div
                              ref={setExpandedAnswerEl}
                              className="cozy-scrollbar mt-1 max-h-72 overflow-y-auto overscroll-contain rounded-2xl border border-[#E8DFD3] bg-white p-3.5 leading-relaxed text-[#3A322C]"
                            >
                              <BuddyMessageText text={q.answer} />
                            </div>
                          ) : (
                            <p className="mt-1 text-[#9B8E80]">
                              기록된 답변이 없습니다. (오류·차단 또는 이전 버전 로그)
                            </p>
                          )}
                        </div>

                        <div>
                          <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8C7E71]">
                            RAG 참고 문서
                          </p>
                          {q.referencedSlugs.length > 0 ? (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {q.referencedSlugs.map((path) => (
                                <Link
                                  key={`${q.id}-${path}`}
                                  to={path}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#CEE0D0] bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#4F7253] hover:bg-[#EEF4EF]"
                                >
                                  <FileText className="h-3 w-3" />
                                  {path}
                                </Link>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-1 text-[#9B8E80]">
                              매칭된 참고 문서 없음 (프로필·일반 컨텍스트 기반)
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              </div>

              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1EAE0] bg-[#FAF8F3]/60 px-6 py-3">
                  <span className="font-mono text-[11px] text-[#8C7E71]">
                    전체 {filteredQueries.length}건 중 {startIdx + 1}–{endIdx}건 ({safePage}/{totalPages} 페이지)
                  </span>
                  <nav className="flex items-center gap-1" aria-label="AI 질문 기록 페이지네이션">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setQueryPage((p) => Math.max(1, p - 1));
                        setExpandedQueryId(null);
                      }}
                      aria-label="이전 페이지"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E2D6C5] bg-white text-[#62574D] transition-colors hover:bg-[#EFE7DA] hover:text-[#2B2520] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    {pageNumbers.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setQueryPage(p);
                          setExpandedQueryId(null);
                        }}
                        aria-current={p === safePage ? 'page' : undefined}
                        className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-2 font-mono text-[11px] font-semibold transition-colors ${
                          p === safePage
                            ? 'border-[#2B2520] bg-[#2B2520] text-[#FAF7F2]'
                            : 'border-[#E2D6C5] bg-white text-[#62574D] hover:bg-[#EFE7DA] hover:text-[#2B2520]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setQueryPage((p) => Math.min(totalPages, p + 1));
                        setExpandedQueryId(null);
                      }}
                      aria-label="다음 페이지"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E2D6C5] bg-white text-[#62574D] transition-colors hover:bg-[#EFE7DA] hover:text-[#2B2520] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </nav>
                </div>
              )}
            </>
          );
        })()}
      </section>

      {/* 5. 최근 수정 콘텐츠 5건 */}
      <section className="overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <div className="flex items-center justify-between border-b border-[#E8DFD3] bg-[#F4EFE6]/60 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <img
              src={BUDDIES.lumo.sprites.avatar}
              alt="lumo"
              className="h-7 w-7 rounded-full border border-[#F5DF9F] bg-[#FEF7E2]"
              draggable={false}
            />
            <h2 className="text-sm font-bold text-[#2B2520]">최근 수정 콘텐츠 (최대 5건)</h2>
          </div>
          <span className="font-mono text-[11px] text-[#8C7E71]">Recent Activity</span>
        </div>

        {data.recentUpdates.length === 0 ? (
          <div className="p-6">
            <EmptyView title="등록된 콘텐츠가 없습니다." description="새 게시글 또는 프로젝트를 작성해 보세요." />
          </div>
        ) : (
          <div className="divide-y divide-[#F1EAE0]">
            {data.recentUpdates.map((item) => {
              const isPost = item.contentType === 'POST';
              const editUrl = isPost
                ? `/admin/posts/${item.id}/edit`
                : `/admin/projects/${item.id}/edit`;
              return (
                <div
                  key={`${item.contentType}-${item.id}`}
                  className="flex flex-col justify-between gap-2 px-6 py-4 transition-colors hover:bg-[#FAF8F3]/80 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                        isPost
                          ? 'border-[#CEE0D0] bg-[#EEF4EF] text-[#4F7253]'
                          : 'border-[#F3C8BC] bg-[#FCEEE9] text-[#B84734]'
                      }`}
                    >
                      {item.contentType}
                    </span>
                    <span className="truncate text-sm font-semibold text-[#2B2520]">{item.title}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-xs">
                    <span className="rounded-full bg-[#F4EFE6] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#62574D]">
                      {item.status}
                    </span>
                    <span className="font-mono text-[#8C7E71]">{formatDate(item.updatedAt)}</span>
                    <Link
                      to={editUrl}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-white px-3 py-1 font-semibold text-[#4A4038] transition-colors hover:border-[#2B2520] hover:text-[#2B2520]"
                    >
                      <Pencil className="h-3 w-3" />
                      수정
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
