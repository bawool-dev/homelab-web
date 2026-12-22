import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, FolderPlus, Pencil } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { DashboardData } from '../../types/api';
import { BUDDIES } from '../../content/buddies';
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
    {
      label: '발행 게시글',
      value: data.counts.publishedPosts,
      to: '/admin/posts',
      accent: BUDDIES.buggy.color,
      softBg: BUDDIES.buggy.softBg,
      deep: BUDDIES.buggy.colorDeep,
      tag: 'IT Lab',
    },
    {
      label: '초안 게시글',
      value: data.counts.draftPosts,
      to: '/admin/posts',
      accent: BUDDIES.lumo.color,
      softBg: BUDDIES.lumo.softBg,
      deep: BUDDIES.lumo.colorDeep,
      tag: 'Draft',
    },
    {
      label: '전체 프로젝트',
      value: data.counts.totalProjects,
      to: '/admin/projects',
      accent: '#2B2520',
      softBg: '#F4EFE6',
      deep: '#4A4038',
      tag: 'Archive',
    },
    {
      label: '공개 프로젝트',
      value: data.counts.visibleProjects,
      to: '/admin/projects',
      accent: BUDDIES.pip.color,
      softBg: BUDDIES.pip.softBg,
      deep: BUDDIES.pip.colorDeep,
      tag: 'Live',
    },
  ];

  return (
    <div className="space-y-6">
      <PageMeta title="관리자 대시보드" />

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#8C7E71]">
            Studio Overview
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
            관리자 대시보드
          </h1>
          <p className="mt-0.5 text-xs text-[#6E6257]">
            BW.lab 콘텐츠 현황 요약 및 최근 수정 항목을 한눈에 확인합니다.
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

      {/* 집계 카드 4개 */}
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
              {card.value}
            </p>
          </Link>
        ))}
      </div>

      {/* 최근 수정 콘텐츠 5건 */}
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
