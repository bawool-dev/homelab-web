import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FolderGit2 } from 'lucide-react';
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
    <div className="space-y-6">
      <PageMeta title="Projects" description="개발 및 홈랩 인프라 프로젝트 포트폴리오" />

      <header className="space-y-1.5 border-b border-slate-200 pb-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">Projects</p>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">프로젝트 포트폴리오</h1>
        <p className="text-sm text-slate-600">직접 설계하고 구축한 개발(DEV) 및 인프라(INFRA) 프로젝트입니다.</p>
      </header>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TYPE_TABS.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            onClick={() => setFilter(tab.value, 1)}
            className={`shrink-0 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              type === tab.value
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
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
        <EmptyView title="공개된 프로젝트가 없습니다." description="관리자 화면에서 프로젝트를 등록하고 공개로 전환해 보세요." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((proj) => {
              const period = formatPeriod(proj.startDate, proj.endDate);
              return (
                <Link
                  key={proj.id}
                  to={`/projects/${proj.slug}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm"
                >
                  {proj.thumbnailUrl ? (
                    <div className="aspect-video w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                      <img
                        src={proj.thumbnailUrl}
                        alt={proj.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="flex aspect-video w-full items-center justify-center border-b border-slate-100 bg-slate-100 text-slate-400">
                      <FolderGit2 className="h-8 w-8" />
                    </div>
                  )}

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="truncate text-base font-bold text-slate-900 group-hover:text-slate-700">
                        {proj.title}
                      </h2>
                      <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                        {proj.type}
                      </span>
                    </div>
                    {period && <p className="mt-1 font-mono text-xs text-slate-500">{period}</p>}
                    <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">
                      {proj.summary}
                    </p>
                    {proj.techStack.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {proj.techStack.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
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

          <Pagination meta={result.page} onChangePage={(nextPage) => setFilter(type, nextPage)} />
        </>
      )}
    </div>
  );
}
