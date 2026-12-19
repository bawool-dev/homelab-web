import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, FolderGit2 } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { PageResponse, ProjectSummary } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Pagination } from '../../components/common/Pagination';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { formatPeriod } from '../../utils/format';

const TYPE_TABS = [
  { value: '', label: '전체' },
  { value: 'dev', label: '개발 (DEV)' },
  { value: 'infra', label: '인프라 (INFRA)' },
];

export function ProjectListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const type = (searchParams.get('type') || '').toLowerCase();
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [result, setResult] = useState<PageResponse<ProjectSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    publicApi
      .getProjects({
        type: type || undefined,
        page,
        size: 20,
      })
      .then(setResult)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [type, page]);

  const setFilter = (nextType: string, nextPage = 1) => {
    const params = new URLSearchParams();
    if (nextType) params.set('type', nextType);
    if (nextPage > 1) params.set('page', String(nextPage));
    setSearchParams(params);
  };

  return (
    <div className="w-full bg-white text-[#1A1A1C]">
      <PageMeta title="Projects" description="개발 및 홈랩 인프라 프로젝트 포트폴리오" />

      {/* Dark Atmospheric Subpage Header */}
      <section
        className="relative overflow-hidden bg-[#0A0B0D] px-5 pb-16 pt-32 text-white sm:px-8 sm:pb-20 sm:pt-36"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 85% at 15% 105%, rgba(0, 229, 212, 0.34) 0%, rgba(14, 147, 144, 0.28) 45%, rgba(10, 11, 13, 0) 75%)',
        }}
      >
        <div className="mx-auto max-w-6xl">
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#00E5D4] uppercase">
            Projects
          </p>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl"
          >
            프로젝트 포트폴리오
          </motion.h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
            직접 설계하고 구축·운영한 개발(DEV) 및 홈랩 인프라(INFRA) 프로젝트입니다.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-8 px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.value || 'all'}
              type="button"
              onClick={() => setFilter(tab.value, 1)}
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                type === tab.value
                  ? 'border-[#013E3E] bg-[#013E3E] text-white'
                  : 'border-[#DCE4E4] bg-[#F4F8F8] text-[#5A6468] hover:border-[#0E9390]/45 hover:text-[#141619]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingView />
        ) : error || !result ? (
          <ErrorView message={error || '프로젝트 목록을 불러올 수 없습니다.'} onRetry={load} />
        ) : result.data.length === 0 ? (
          <EmptyView
            title="공개된 프로젝트가 없습니다."
            description="관리자 화면에서 프로젝트를 등록하고 공개로 전환해 보세요."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {result.data.map((proj, idx) => {
                const period = formatPeriod(proj.startDate, proj.endDate);
                return (
                  <motion.div
                    key={proj.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: idx * 0.05 }}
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
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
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
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-lg font-bold leading-snug text-[#141619] transition-colors group-hover:text-[#0E9390]">
                            {proj.title}
                          </h2>
                          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#5A6468] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0E9390]" />
                        </div>
                        {period && <p className="mt-1 font-mono text-xs text-[#5A6468]">{period}</p>}
                        <p className="mt-2.5 line-clamp-2 flex-1 text-sm leading-relaxed text-[#5A6468]">
                          {proj.summary}
                        </p>
                        {proj.techStack.length > 0 && (
                          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#DCE4E4] pt-4">
                            {proj.techStack.slice(0, 5).map((tech) => (
                              <span
                                key={tech}
                                className="rounded-full border border-[#0E9390]/30 bg-[#F4F8F8] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#013E3E]"
                              >
                                {tech}
                              </span>
                            ))}
                            {proj.techStack.length > 5 && (
                              <span className="rounded-full bg-[#F4F8F8] px-2.5 py-0.5 font-mono text-[11px] text-[#5A6468]">
                                +{proj.techStack.length - 5}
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

            <Pagination meta={result.page} onChangePage={(nextPage) => setFilter(type, nextPage)} />
          </>
        )}
      </div>
    </div>
  );
}
