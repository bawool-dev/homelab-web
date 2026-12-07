import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Server, FolderGit2 } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { HomeData } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { formatDate } from '../../utils/format';

export function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);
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
  }, []);

  if (loading) return <LoadingView />;
  if (error || !data) return <ErrorView message={error || '홈 데이터를 불러올 수 없습니다.'} onRetry={load} />;

  return (
    <div className="space-y-12">
      <PageMeta title="Home" description={data.profile.headline} />

      {/* Hero + 핵심 역량 (FR-004) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
            <Server className="h-3.5 w-3.5 text-slate-900" />
            Personal Homelab &amp; Engineering Portfolio
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            {data.profile.name}
          </h1>
          <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
            {data.profile.headline}
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link
              to="/about"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              About 더보기
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Projects 보기
            </Link>
          </div>
        </div>

        {data.profile.coreCompetencies.length > 0 && (
          <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {data.profile.coreCompetencies.map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-colors hover:border-slate-300"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Layers className="h-4 w-4 shrink-0 text-slate-700" />
                  <span>{item.title}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 대표 프로젝트 최대 3개 (FR-005: 0개면 영역 숨김) */}
      {data.featuredProjects.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">대표 프로젝트</h2>
              <p className="text-xs text-slate-500">주요 개발 및 홈랩 인프라 구축 프로젝트</p>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-slate-900"
            >
              전체 보기
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.featuredProjects.map((proj) => (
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
                    <h3 className="truncate text-base font-semibold text-slate-900 group-hover:text-slate-700">
                      {proj.title}
                    </h3>
                    <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                      {proj.type}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">
                    {proj.summary}
                  </p>
                  {proj.techStack.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {proj.techStack.slice(0, 4).map((tech) => (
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
            ))}
          </div>
        </section>
      )}

      {/* 최신 IT Lab 글 최대 5개 (FR-006) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 sm:text-xl">최신 IT Lab 글</h2>
            <p className="text-xs text-slate-500">홈랩 구축기, 기술 문서 및 트러블슈팅 기록</p>
          </div>
          <Link
            to="/lab"
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            전체 보기
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {data.latestPosts.length === 0 ? (
          <EmptyView title="아직 발행된 IT Lab 글이 없습니다." description="관리자 화면에서 첫 기술 문서를 작성해 보세요." />
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {data.latestPosts.map((post) => (
              <Link
                key={post.id}
                to={`/lab/${post.slug}`}
                className="flex flex-col justify-between gap-1.5 px-5 py-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="shrink-0 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {post.category.name}
                  </span>
                  <span className="truncate text-sm font-semibold text-slate-900">{post.title}</span>
                </div>
                <time className="shrink-0 font-mono text-xs text-slate-500">
                  {formatDate(post.publishedAt)}
                </time>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
