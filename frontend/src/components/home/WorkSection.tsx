import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, BookOpen, FolderGit2, Layers, Sparkles } from 'lucide-react';
import type { HomeData } from '../../types/api';
import { formatDate, formatPeriod } from '../../utils/format';
import { journey, now } from '../../content/me';

interface Props {
  data: HomeData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function WorkSection({ data, loading, error, onRetry }: Props) {
  const [activeTab, setActiveTab] = useState<'lab' | 'now'>('lab');

  return (
    <div className="w-full bg-white text-[#141619]">
      {/* =================================================================== */}
      {/* A. Featured Projects Showcase + Deep Petrol CTA Banner              */}
      {/* =================================================================== */}
      <section aria-labelledby="projects-showcase-title" className="px-5 py-24 sm:px-8 sm:py-32">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#0E9390] uppercase">
                Featured Projects
              </p>
              <h2
                id="projects-showcase-title"
                className="mt-3 font-display text-3xl font-bold tracking-tight text-[#141619] sm:text-5xl"
              >
                직접 설계하고 구현한 프로젝트
              </h2>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#DCE4E4] px-4 py-2 text-xs font-semibold text-[#141619] transition-colors hover:border-[#0E9390] hover:text-[#0E9390] sm:self-auto"
            >
              전체 프로젝트 보기
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading && (
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-80 animate-pulse rounded-3xl bg-[#F4F8F8]" />
              ))}
            </div>
          )}

          {!loading && (error || !data) && (
            <div className="mt-10 rounded-3xl border border-[#DCE4E4] bg-[#F4F8F8] p-8 text-center">
              <p className="text-sm font-medium text-[#141619]">
                {error || '작업물을 불러오지 못했습니다.'}
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#141619] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0E9390]"
              >
                다시 불러오기
              </button>
            </div>
          )}

          {!loading && data && data.featuredProjects.length > 0 && (
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.featuredProjects.map((proj, idx) => {
                const period = formatPeriod(proj.startDate, proj.endDate);
                return (
                  <motion.div
                    key={proj.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.45, delay: idx * 0.08 }}
                  >
                    <Link
                      to={`/projects/${proj.slug}`}
                      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-[#DCE4E4] bg-white transition-all duration-300 hover:-translate-y-1 hover:border-[#0E9390]"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0A0B0D]">
                        {proj.thumbnailUrl ? (
                          <img
                            src={proj.thumbnailUrl}
                            alt={proj.title}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div
                            className="flex h-full w-full flex-col justify-between p-6 text-white"
                            style={{
                              backgroundImage:
                                idx % 2 === 0
                                  ? 'radial-gradient(ellipse 80% 70% at 85% 90%, rgba(0,229,212,0.5), rgba(14,147,144,0.28) 45%, rgba(10,11,13,0) 75%)'
                                  : 'radial-gradient(ellipse 80% 70% at 15% 85%, rgba(14,147,144,0.6), rgba(1,62,62,0.35) 45%, rgba(10,11,13,0) 75%)',
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[11px] uppercase tracking-wider text-[#8FE3DB]/75">
                                {proj.slug}
                              </span>
                              <FolderGit2 className="h-5 w-5 text-[#00E5D4]" />
                            </div>
                            <p className="font-display text-2xl font-bold leading-tight tracking-tight text-white">
                              {proj.title}
                            </p>
                          </div>
                        )}

                        <span className="absolute left-4 top-4 rounded-full border border-white/15 bg-[#0A0B0D]/80 px-3 py-1 font-mono text-[11px] font-semibold text-[#8FE3DB] backdrop-blur-md">
                          {proj.type}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-6">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-lg font-bold leading-snug text-[#141619] transition-colors group-hover:text-[#0E9390]">
                            {proj.title}
                          </h3>
                          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#5A6468] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0E9390]" />
                        </div>
                        {period && (
                          <p className="mt-1 font-mono text-xs text-[#5A6468]">{period}</p>
                        )}
                        <p className="mt-2.5 line-clamp-2 flex-1 text-sm leading-relaxed text-[#5A6468]">
                          {proj.summary}
                        </p>

                        {proj.techStack.length > 0 && (
                          <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#DCE4E4] pt-4">
                            {proj.techStack.slice(0, 4).map((tech) => (
                              <span
                                key={tech}
                                className="rounded-full border border-[#0E9390]/30 bg-[#F4F8F8] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#013E3E]"
                              >
                                {tech}
                              </span>
                            ))}
                            {proj.techStack.length > 4 && (
                              <span className="rounded-full bg-[#F4F8F8] px-2.5 py-0.5 font-mono text-[11px] text-[#5A6468]">
                                +{proj.techStack.length - 4}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Deep Petrol CTA Banner */}
          <div
            className="relative mt-10 flex flex-col justify-between gap-6 overflow-hidden rounded-3xl border border-white/10 bg-[#013E3E] px-7 py-9 text-white sm:flex-row sm:items-center sm:px-10 sm:py-11"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 55% 110% at 92% 105%, rgba(0, 229, 212, 0.45) 0%, rgba(14, 147, 144, 0.25) 45%, rgba(1, 62, 62, 0) 75%)',
            }}
          >
            <div className="relative z-10">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#8FE3DB]">
                Portfolio Archive
              </p>
              <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                개발(DEV)과 홈랩 인프라(INFRA) 전체 프로젝트를 확인해 보세요.
              </h3>
            </div>
            <Link
              to="/projects"
              className="relative z-10 inline-flex shrink-0 items-center gap-2 self-start bg-white px-6 py-3 text-sm font-semibold text-[#013E3E] transition-all hover:bg-[#00E5D4] sm:self-auto"
            >
              Portfolio 바로가기
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* B. Cleanroom Knowledge Editorial Band + Interactive Pill Tabs       */}
      {/* =================================================================== */}
      <section className="px-4 pb-24 sm:px-8 sm:pb-32">
        <div
          className="mx-auto max-w-7xl rounded-[2rem] border border-[#DCE4E4] bg-[#F4F8F8] px-5 py-16 sm:px-10 sm:py-24"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 65% 40% at 50% 0%, rgba(0, 229, 212, 0.1) 0%, rgba(244, 248, 248, 0) 70%)',
          }}
        >
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#0E9390] uppercase">
              Knowledge &amp; Log
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#141619] sm:text-5xl">
              기록하고, 축적합니다.
            </h2>

            {/* Animated Pill Tab Switcher */}
            <div className="mt-8 inline-flex rounded-full border border-[#DCE4E4] bg-white p-1.5">
              {(
                [
                  { id: 'lab', label: '최신 IT Lab 글' },
                  { id: 'now', label: '요즘의 나 & 여정' },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative rounded-full px-5 py-2 text-xs font-semibold transition-colors sm:px-6 sm:text-sm ${
                      selected ? 'text-white' : 'text-[#5A6468] hover:text-[#141619]'
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="home-showcase-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#013E3E]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'lab' ? (
              <motion.div
                key="tab-lab"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch"
              >
                {/* Left Optical Dark Card */}
                <div
                  className="relative flex min-h-[20rem] flex-col justify-between overflow-hidden rounded-3xl bg-[#0A0B0D] p-7 text-white lg:col-span-5 sm:p-9"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 55%, rgba(0, 229, 212, 0.28) 0%, rgba(14, 147, 144, 0.2) 42%, rgba(10, 11, 13, 0) 74%)',
                  }}
                >
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-56 w-56 rounded-full border border-[#00E5D4]/30" />
                    <div className="absolute h-40 w-40 rounded-full border border-[#0E9390]/40" />
                    <div className="absolute h-20 w-20 rounded-full bg-[#00E5D4]/20 blur-md" />
                  </div>

                  <div className="relative z-10 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00E5D4]/30 bg-[#013E3E]/70 px-3 py-1 font-mono text-[11px] font-medium text-[#8FE3DB]">
                      <BookOpen className="h-3.5 w-3.5 text-[#00E5D4]" />
                      IT Lab Knowledge
                    </span>
                    <Sparkles className="h-4 w-4 text-[#00E5D4]" />
                  </div>

                  <div className="relative z-10 mt-10">
                    <h3 className="font-display text-2xl font-bold leading-snug text-white sm:text-3xl">
                      직접 부딪히고 해결한
                      <br />
                      홈랩 · 트러블슈팅 기록
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-white/65">
                      Proxmox, Linux, Docker, 네트워크, 보안, Spring Boot 실전 운영 경험을 문서로 남깁니다.
                    </p>
                    <Link
                      to="/lab"
                      className="mt-6 inline-flex items-center gap-2 bg-[#0E9390] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#00E5D4] hover:text-[#0A0B0D]"
                    >
                      IT Lab 전체 글 보기
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Right iCore-style Knowledge Hairline List */}
                <div className="flex flex-col justify-between rounded-3xl border border-[#DCE4E4] bg-white p-6 lg:col-span-7 sm:p-8">
                  {!data || data.latestPosts.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                      <Layers className="h-8 w-8 text-[#5A6468]/50" />
                      <p className="mt-3 text-sm font-semibold text-[#141619]">
                        아직 공개된 IT Lab 글이 없습니다.
                      </p>
                      <p className="mt-1 text-xs text-[#5A6468]">
                        관리자 화면에서 첫 번째 홈랩 기술 글을 발행해 보세요.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#DCE4E4]">
                      {data.latestPosts.map((post, idx) => (
                        <li key={post.id}>
                          <Link
                            to={`/lab/${post.slug}`}
                            className="group flex flex-col gap-2 py-5 transition-colors first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-5"
                          >
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                {idx === 0 && (
                                  <span className="rounded-full bg-[#0E9390] px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                    NEW
                                  </span>
                                )}
                                <span className="rounded-full border border-[#0E9390]/45 bg-[#F4F8F8] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0E9390]">
                                  [{post.category.name}]
                                </span>
                                <time className="font-mono text-xs text-[#5A6468]">
                                  {formatDate(post.publishedAt)}
                                </time>
                              </div>
                              <h4 className="truncate text-base font-bold text-[#141619] transition-colors group-hover:text-[#0E9390] sm:text-lg">
                                {post.title}
                              </h4>
                            </div>

                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DCE4E4] text-[#141619] transition-all group-hover:border-[#0E9390] group-hover:bg-[#0E9390] group-hover:text-white">
                              <ArrowUpRight className="h-4 w-4" />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-6 flex items-center justify-between border-t border-[#DCE4E4] pt-5 text-xs text-[#5A6468]">
                    <span>최근 발행된 기술 문서</span>
                    <Link
                      to="/lab"
                      className="inline-flex items-center gap-1 font-semibold text-[#141619] hover:text-[#0E9390]"
                    >
                      더 많은 글 보기
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="tab-now"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12"
              >
                <div
                  className="flex flex-col justify-between rounded-3xl bg-[#013E3E] p-7 text-white lg:col-span-5 sm:p-9"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 82% 18%, rgba(0, 229, 212, 0.32) 0%, rgba(1, 62, 62, 0) 72%)',
                  }}
                >
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00E5D4]/35 bg-white/10 px-3 py-1 font-mono text-[11px] text-[#8FE3DB]">
                      NOW · {now.asOf}
                    </span>
                    <h3 className="mt-5 font-display text-2xl font-bold text-white sm:text-3xl">
                      요즘 집중하고 있는 것들
                    </h3>
                  </div>

                  <dl className="mt-8 space-y-4">
                    {now.items.map((item) => (
                      <div key={item.label} className="border-t border-white/15 pt-3.5">
                        <dt className="font-mono text-[11px] uppercase tracking-wider text-[#00E5D4]">
                          {item.label}
                        </dt>
                        <dd className="mt-1 text-sm font-medium text-white/95">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="rounded-3xl border border-[#DCE4E4] bg-white p-6 lg:col-span-7 sm:p-8">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0E9390]">
                    Timeline
                  </p>
                  <h3 className="mt-2 font-display text-xl font-bold text-[#141619] sm:text-2xl">
                    걸어온 길
                  </h3>

                  <ol className="mt-6 divide-y divide-[#DCE4E4]">
                    {journey.map((step) => (
                      <li
                        key={step.year}
                        className="flex flex-col gap-2 py-4 sm:flex-row sm:items-baseline sm:gap-6"
                      >
                        <span className="w-16 shrink-0 font-mono text-sm font-bold text-[#0E9390]">
                          {step.year}
                        </span>
                        <div>
                          <p className="text-base font-bold text-[#141619]">{step.title}</p>
                          <p className="mt-1 text-sm leading-relaxed text-[#5A6468]">{step.note}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
}
