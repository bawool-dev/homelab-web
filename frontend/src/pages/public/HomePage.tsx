import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FolderGit2,
  MessageCircle,
  Server,
} from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { HomeData, SkillGroup } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Hero } from '../../components/home/Hero';
import { BUDDIES, BUDDY_LIST, openBuddyChat } from '../../content/buddies';
import { formatDate, formatPeriod } from '../../utils/format';

const FALLBACK_SKILLS: SkillGroup[] = [
  { category: 'Backend', items: ['Java 21', 'Spring Boot', 'JPA', 'MariaDB'] },
  { category: 'Frontend', items: ['React 19', 'TypeScript', 'Tailwind CSS', 'Vite'] },
  { category: 'Homelab & Infra', items: ['Proxmox VE', 'Docker Compose', 'Nginx', 'Cloudflare'] },
  { category: 'AI & Automation', items: ['Local LLM RAG', 'SSE Streaming', 'Automated Backup'] },
];

function formatUptime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (days > 0) return `${days}일 ${hours}시간 ${minutes}분`;
  if (hours > 0) return `${hours}시간 ${minutes}분`;
  return `${Math.max(1, minutes)}분`;
}

function formatKstShort(iso: string | null | undefined): string {
  if (!iso) return '일일 자동 백업 대기';
  return `${iso.replace('T', ' ').slice(0, 16)} KST`;
}

export function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);
  const [skills, setSkills] = useState<SkillGroup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    setError(null);
    publicApi
      .getHome()
      .then(setData)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    publicApi
      .getProfile()
      .then((profile) => setSkills(profile.skills))
      .catch(() => {});
  }, []);

  const displaySkills = skills.length > 0 ? skills : FALLBACK_SKILLS;
  const latestPosts = data?.latestPosts ?? [];
  const featuredProjects = data?.featuredProjects ?? [];
  const serverStatus = data?.serverStatus ?? null;
  const liveMetrics = [
    {
      label: '연속 가동 시간',
      value: serverStatus ? formatUptime(serverStatus.uptimeSeconds) : '연결 확인 중...',
    },
    {
      label: '마지막 재시작',
      value: serverStatus ? formatKstShort(serverStatus.deployedAt) : '-',
    },
    {
      label: '마지막 백업 성공',
      value: serverStatus ? formatKstShort(serverStatus.lastBackupAt) : '-',
    },
    {
      label: '로컬 AI 엔진',
      value: serverStatus
        ? serverStatus.aiEnabled
          ? serverStatus.aiAvgLatencyMs24h != null && serverStatus.aiSuccessCount24h > 0
            ? `활성 · 24h 평균 ${(serverStatus.aiAvgLatencyMs24h / 1000).toFixed(1)}s`
            : '사용 설정됨'
          : '대기 중'
        : '-',
    },
  ];

  return (
    <div className="w-full bg-[#FAF8F3]">
      <PageMeta
        title="Home"
        description={data?.profile.headline || 'AI Buddies와 함께 기록하는 개인 홈랩 연구실'}
      />

      {/* 1. Living Buggy & Friends Free-Roaming Hero + Ask-a-Buddy RAG Bar */}
      <Hero name={data?.profile.name || 'BW'} />

      {/* 2. Meet Buggy & Friends — Practical Entry Cards */}
      <section className="mx-auto max-w-[1400px] px-4 py-5 sm:px-8 sm:py-6">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#8C7E71]">
              AI Buddies
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
              세 친구가 안내하는 BW.lab
            </h2>
          </div>
          <span className="hidden rounded-full border border-[#E5DACB] bg-white px-3 py-1 font-mono text-[11px] text-[#6E6257] sm:inline-flex">
            로컬 AI RAG · 영역별 안내
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {BUDDY_LIST.map((b, idx) => (
            <motion.div
              key={b.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              className="cozy-card group flex flex-col justify-between rounded-3xl p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold"
                      style={{ backgroundColor: b.softBg, color: b.colorDeep }}
                    >
                      {b.domainLabel}
                    </span>
                    <h3 className="mt-2 font-display text-xl font-extrabold text-[#2B2520]">
                      {b.name}{' '}
                      <span className="text-sm font-semibold text-[#6E6257]">· {b.titleKo}</span>
                    </h3>
                  </div>
                  <div className="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center">
                    {b.id === 'lumo' && (
                      <span
                        aria-hidden="true"
                        className="animate-lumo-tail-glow pointer-events-none absolute inset-1 rounded-full blur-md"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(255, 245, 190, 0.9) 0%, rgba(244, 197, 83, 0.45) 55%, transparent 78%)',
                        }}
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={`buddy-ground-shadow pointer-events-none absolute bottom-0.5 left-1/2 h-2.5 rounded-full blur-[1.5px] ${
                        b.id === 'lumo'
                          ? 'animate-shadow-float w-10'
                          : 'animate-shadow-breathe w-12'
                      }`}
                      style={{ animationDelay: `${idx * 0.55}s` }}
                    />
                    <img
                      src={b.sprites.alt}
                      alt={b.name}
                      className={`relative h-16 w-16 object-contain transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105 ${
                        b.id === 'lumo' ? 'animate-buddy-float' : 'animate-buddy-breathe'
                      }`}
                      style={{
                        animationDelay: `${idx * 0.55}s`,
                        filter:
                          b.id === 'lumo'
                            ? 'drop-shadow(0 4px 8px rgba(64, 48, 34, 0.12)) drop-shadow(0 0 8px rgba(244, 197, 83, 0.38))'
                            : 'drop-shadow(0 4px 8px rgba(64, 48, 34, 0.14))',
                      }}
                      draggable={false}
                    />
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#62574D]">{b.tagline}</p>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-[#F1EAE0] pt-4">
                <Link
                  to={b.route}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: b.color }}
                >
                  <span>바로 가기</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => openBuddyChat({ buddyId: b.id })}
                  className="inline-flex items-center gap-1 rounded-2xl border border-[#E5DACB] bg-[#FAF7F2] px-3 py-2 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#2B2520] hover:bg-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>대화</span>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3. Latest IT Lab Posts — Guided by Buggy */}
      <section className="mx-auto max-w-[1400px] px-4 py-7 sm:px-8 sm:py-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={BUDDIES.buggy.sprites.avatar}
              alt="buggy"
              className="h-12 w-12 rounded-full border border-[#CBE0D1] bg-[#EBF3ED] shadow-2xs"
            />
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#5B8A68]">
                IT Lab · Latest Notes
              </p>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
                최근 트러블슈팅 &amp; 기술 기록
              </h2>
            </div>
          </div>

          <Link
            to="/lab"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#CBE0D1] bg-[#EBF3ED] px-4 py-2 text-xs font-semibold text-[#436B4E] transition-colors hover:bg-[#5B8A68] hover:text-white"
          >
            <span>IT Lab 전체 보기</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-3xl border border-[#E8DFD3] bg-white/70"
              />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-[#E8DFD3] bg-white p-6 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-4">
              <img src={BUDDIES.buggy.sprites.active} alt="buggy" className="h-14 w-14 object-contain" />
              <div>
                <p className="text-sm font-bold text-[#2B2520]">
                  백엔드 API 연결 대기 중이에요
                </p>
                <p className="mt-0.5 text-xs text-[#6E6257]">
                  실서버(`bwlab.dev`)에서는 DB에 저장된 최신 IT Lab 글이 자동으로 표시됩니다.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={load}
              className="rounded-full border border-[#CBE0D1] bg-[#EBF3ED] px-4 py-2 text-xs font-semibold text-[#436B4E] hover:bg-[#5B8A68] hover:text-white"
            >
              다시 불러오기
            </button>
          </div>
        ) : latestPosts.length === 0 ? (
          <div className="flex items-center gap-4 rounded-3xl border border-dashed border-[#DFD4C4] bg-white/70 p-7">
            <img src={BUDDIES.buggy.sprites.alt} alt="buggy" className="h-14 w-14 object-contain" />
            <div>
              <p className="text-sm font-bold text-[#2B2520]">아직 발행된 IT Lab 글이 없어요</p>
              <p className="mt-0.5 text-xs text-[#6E6257]">
                관리자 화면에서 첫 번째 트러블슈팅이나 홈랩 구축 기록을 작성해 보세요!
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {latestPosts.slice(0, 6).map((post) => (
              <Link
                key={post.id}
                to={`/lab/${post.slug}`}
                className="cozy-card group flex items-start justify-between gap-4 rounded-3xl p-5"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-[#EBF3ED] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#436B4E]">
                      {post.category.name}
                    </span>
                    <time className="font-mono text-[11px] text-[#8C7E71]">
                      {formatDate(post.publishedAt)}
                    </time>
                  </div>
                  <h3 className="line-clamp-2 font-display text-base font-bold text-[#2B2520] transition-colors group-hover:text-[#436B4E] sm:text-lg">
                    {post.title}
                  </h3>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4EFE6] text-[#5B8A68] transition-colors group-hover:bg-[#5B8A68] group-hover:text-white">
                  <BookOpen className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 4. Featured Projects — Guided by Pip */}
      <section className="mx-auto max-w-[1400px] px-4 py-7 sm:px-8 sm:py-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={BUDDIES.pip.sprites.avatar}
              alt="pip"
              className="h-12 w-12 rounded-full border border-[#F2C9C0] bg-[#FCECE8] shadow-2xs"
            />
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#D45B46]">
                Projects · Built &amp; Shipped
              </p>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
                대표 프로젝트 아카이브
              </h2>
            </div>
          </div>

          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F2C9C0] bg-[#FCECE8] px-4 py-2 text-xs font-semibold text-[#B84734] transition-colors hover:bg-[#D45B46] hover:text-white"
          >
            <span>프로젝트 전체 보기</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-64 animate-pulse rounded-3xl border border-[#E8DFD3] bg-white/70"
              />
            ))}
          </div>
        ) : featuredProjects.length === 0 ? (
          <div className="flex items-center gap-4 rounded-3xl border border-dashed border-[#DFD4C4] bg-white/70 p-7">
            <img src={BUDDIES.pip.sprites.alt} alt="pip" className="h-14 w-14 object-contain" />
            <div>
              <p className="text-sm font-bold text-[#2B2520]">
                {error
                  ? '실서버 연결 시 대표 프로젝트 카드가 표시됩니다'
                  : '등록된 대표 프로젝트가 아직 없어요'}
              </p>
              <p className="mt-0.5 text-xs text-[#6E6257]">
                Projects 페이지에서 개발(DEV) 및 홈랩 인프라(INFRA) 프로젝트를 확인할 수 있어요.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProjects.slice(0, 6).map((proj, idx) => {
              const period = formatPeriod(proj.startDate, proj.endDate);
              return (
                <Link
                  key={proj.id}
                  to={`/projects/${proj.slug}`}
                  className="cozy-card group flex h-full flex-col overflow-hidden rounded-3xl"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F4EFE6]">
                    {proj.thumbnailUrl ? (
                      <img
                        src={proj.thumbnailUrl}
                        alt={proj.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className="flex h-full w-full flex-col justify-between p-5"
                        style={{
                          background:
                            idx % 2 === 0
                              ? 'linear-gradient(135deg, #FCECE8 0%, #FDF5DF 100%)'
                              : 'linear-gradient(135deg, #EBF3ED 0%, #F4EFE6 100%)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-semibold text-[#6E6257]">
                            {proj.slug}
                          </span>
                          <FolderGit2 className="h-5 w-5 text-[#D45B46]" />
                        </div>
                        <p className="font-display text-xl font-extrabold leading-snug text-[#2B2520]">
                          {proj.title}
                        </p>
                      </div>
                    )}
                    <span className="absolute left-3.5 top-3.5 rounded-full border border-white/60 bg-white/90 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#B84734] backdrop-blur-sm">
                      {proj.type}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-[#2B2520] transition-colors group-hover:text-[#B84734]">
                        {proj.title}
                      </h3>
                      <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#8C7E71] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#D45B46]" />
                    </div>
                    {period && <p className="mt-1 font-mono text-[11px] text-[#8C7E71]">{period}</p>}
                    <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-[#62574D] sm:text-sm">
                      {proj.summary}
                    </p>
                    {proj.techStack.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F1EAE0] pt-3">
                        {proj.techStack.slice(0, 4).map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full bg-[#F4EFE6] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#4A4038]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Cozy Homelab Desk & Tech Stack — Guided by Lumo */}
      <section className="mx-auto max-w-[1400px] px-4 py-7 sm:px-8 sm:py-10">
        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
          {/* Homelab Live Environment Card */}
          <div className="rounded-3xl border border-[#F3DFAB] bg-[#FDF5DF]/65 p-5 sm:p-7 lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={BUDDIES.lumo.sprites.avatar}
                  alt="lumo"
                  className="h-11 w-11 rounded-full border border-[#F3DFAB] bg-white"
                />
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B37B12]">
                    Self-Hosted Lab
                  </p>
                  <h2 className="font-display text-lg font-extrabold text-[#2B2520]">
                    직접 운영하는 홈랩 환경
                  </h2>
                </div>
              </div>
              <Server className="h-5 w-5 text-[#D99B26]" />
            </div>

            <dl className="mt-5 space-y-2.5">
              {liveMetrics.map((spec) => (
                <div
                  key={spec.label}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl border border-[#F3DFAB]/80 bg-white/85 px-3.5 py-2.5 text-xs"
                >
                  <dt className="font-mono font-semibold text-[#8C7E71]">{spec.label}</dt>
                  <dd className="text-right font-mono font-semibold text-[#2B2520]">{spec.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F7253]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    serverStatus ? 'animate-pulse bg-[#5B8A68]' : 'bg-[#C4B7A6]'
                  }`}
                />
                <span>{serverStatus ? 'Live Self-Hosted Status' : 'Status Standby'}</span>
              </span>
              <Link
                to="/about"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2B2520] hover:text-[#B37B12]"
              >
                <span>About 더 보기</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Practical Skills Overview Card */}
          <div className="rounded-3xl border border-[#E8DFD3] bg-white p-6 sm:p-7 lg:col-span-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8C7E71]">
                  Toolbox &amp; Stack
                </p>
                <h2 className="mt-0.5 font-display text-lg font-extrabold text-[#2B2520]">
                  주로 다루는 기술과 도구
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  openBuddyChat({
                    buddyId: 'buggy',
                    initialPrompt: '주로 사용하는 기술 스택이 궁금해요',
                  })
                }
                className="rounded-full border border-[#E5DACB] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#5B8A68] hover:text-[#4F7253]"
              >
                buggy에게 스택 물어보기
              </button>
            </div>

            <div className="mt-5 divide-y divide-[#F1EAE0]">
              {displaySkills.map((group) => (
                <div
                  key={group.category}
                  className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <span className="w-32 shrink-0 font-mono text-xs font-semibold text-[#6E6257]">
                    {group.category}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((item) => (
                      <span
                        key={item}
                        className="rounded-full border border-[#E8DFD3] bg-[#FAF7F2] px-3 py-1 font-mono text-xs font-medium text-[#2B2520]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
