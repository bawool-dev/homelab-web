import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, FolderPlus, Pencil } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { DashboardData } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { formatDate } from '../../utils/format';

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const statCards = [
    { label: '발행 게시글', value: data.counts.publishedPosts, to: '/admin/posts' },
    { label: '초안 게시글', value: data.counts.draftPosts, to: '/admin/posts' },
    { label: '전체 프로젝트', value: data.counts.totalProjects, to: '/admin/projects' },
    { label: '공개 프로젝트', value: data.counts.visibleProjects, to: '/admin/projects' },
  ];

  return (
    <div className="space-y-6">
      <PageMeta title="관리자 대시보드" />

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">대시보드</h1>
          <p className="text-xs text-slate-500">콘텐츠 현황 요약 및 최근 수정 항목</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/posts/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <FilePlus2 className="h-4 w-4" />새 게시글
          </Link>
          <Link
            to="/admin/projects/new"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FolderPlus className="h-4 w-4" />새 프로젝트
          </Link>
        </div>
      </div>

      {/* 집계 카드 4개 */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {statCards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-xs"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">{card.value}</p>
          </Link>
        ))}
      </div>

      {/* 최근 수정 콘텐츠 5건 */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">최근 수정 콘텐츠 (최대 5건)</h2>
        </div>

        {data.recentUpdates.length === 0 ? (
          <div className="p-6">
            <EmptyView title="등록된 콘텐츠가 없습니다." description="새 게시글 또는 프로젝트를 작성해 보세요." />
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {data.recentUpdates.map((item) => {
              const editUrl =
                item.contentType === 'POST'
                  ? `/admin/posts/${item.id}/edit`
                  : `/admin/projects/${item.id}/edit`;
              return (
                <div
                  key={`${item.contentType}-${item.id}`}
                  className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {item.contentType}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-900">{item.title}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-xs">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-600">{item.status}</span>
                    <span className="font-mono text-slate-500">{formatDate(item.updatedAt)}</span>
                    <Link
                      to={editUrl}
                      className="inline-flex items-center gap-1 font-medium text-slate-800 hover:underline"
                    >
                      <Pencil className="h-3.5 w-3.5" />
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
