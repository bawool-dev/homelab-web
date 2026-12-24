import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, FolderGit2, MessageCircle } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { PageResponse, ProjectSummary } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Pagination } from '../../components/common/Pagination';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { BUDDIES, openBuddyChat } from '../../content/buddies';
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
  const reqSeqRef = useRef(0);

  const load = () => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setError(null);
    publicApi
      .getProjects({
        type: type || undefined,
        page,
        size: 20,
      })
      .then((res) => {
        if (seq !== reqSeqRef.current) return;
        setResult(res);
      })
      .catch((err) => {
        if (seq !== reqSeqRef.current) return;
        setError(extractApiError(err).message);
      })
      .finally(() => {
        if (seq === reqSeqRef.current) {
          setLoading(false);
        }
      });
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
    <div className="w-full bg-[#FAF7F2] text-[#2B2520]">
      <PageMeta title="Projects" description="개발 및 홈랩 인프라 프로젝트 포트폴리오" />

      {/* Warm Terracotta Header with Pip */}
      <section className="border-b border-[#E8DFD3] bg-gradient-to-b from-[#FCECE8]/80 to-[#FAF8F3] px-4 py-8 sm:px-8 sm:py-14">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-5 sm:flex-row sm:items-center sm:gap-6">
          <div className="space-y-2.5 sm:space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F2C9C0] bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#B84734] sm:text-xs">
              Projects · Guided by pip
            </span>
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="font-display text-2xl font-extrabold tracking-tight text-[#2B2520] sm:text-5xl"
            >
              프로젝트 포트폴리오
            </motion.h1>
            <p className="max-w-2xl text-[13px] leading-relaxed text-[#62574D] sm:text-base">
              직접 설계하고 구축·배포까지 끝낸 개발(DEV) 및 홈랩 인프라(INFRA) 결과물입니다.
            </p>
          </div>

          <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={() => openBuddyChat({ buddyId: 'pip' })}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F2C9C0] bg-white px-3.5 py-2 text-xs font-semibold text-[#B84734] shadow-2xs transition-colors hover:bg-[#D45B46] hover:text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>pip에게 추천받기</span>
            </button>
            <img
              src={BUDDIES.pip.sprites.alt}
              alt="체크리스트를 든 pip"
              className="h-18 w-18 shrink-0 animate-buddy-breathe object-contain sm:h-28 sm:w-28"
              draggable={false}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-8 sm:space-y-7 sm:px-8 sm:py-12">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.value || 'all'}
              type="button"
              onClick={() => setFilter(tab.value, 1)}
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                type === tab.value
                  ? 'border-[#D45B46] bg-[#D45B46] text-white'
                  : 'border-[#E5DACB] bg-white text-[#62574D] hover:border-[#D45B46] hover:text-[#B84734]'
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
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.04 }}
                  >
                    <Link
                      to={`/projects/${proj.slug}`}
                      className="cozy-card group flex h-full flex-col overflow-hidden rounded-3xl"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F4EFE6]">
                        {proj.thumbnailUrl ? (
                          <img
                            src={proj.thumbnailUrl}
                            alt={proj.title}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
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
                          <h2 className="font-display text-lg font-bold leading-snug text-[#2B2520] transition-colors group-hover:text-[#B84734]">
                            {proj.title}
                          </h2>
                          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#8C7E71] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#D45B46]" />
                        </div>
                        {period && <p className="mt-1 font-mono text-xs text-[#8C7E71]">{period}</p>}
                        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-[#62574D]">
                          {proj.summary}
                        </p>
                        {proj.techStack.length > 0 && (
                          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F1EAE0] pt-3.5">
                            {proj.techStack.slice(0, 5).map((tech) => (
                              <span
                                key={tech}
                                className="rounded-full bg-[#F4EFE6] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#4A4038]"
                              >
                                {tech}
                              </span>
                            ))}
                            {proj.techStack.length > 5 && (
                              <span className="rounded-full bg-[#F4EFE6] px-2.5 py-0.5 font-mono text-[11px] text-[#8C7E71]">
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

            <Pagination
              meta={result.page}
              onChangePage={(nextPage) => {
                setFilter(type, nextPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
