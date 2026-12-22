import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { PageResponse, ProjectSummary } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Pagination } from '../../components/common/Pagination';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { formatDate } from '../../utils/format';

export function AdminProjectListPage() {
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResponse<ProjectSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    setLoading(true);
    setError(null);
    adminApi
      .getProjects({ type: type || undefined, page, size: 20 })
      .then(setResult)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [type, page]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.deleteProject(deleteTarget.id);
      setDeleteTarget(null);
      load();
    } catch (err) {
      setError(extractApiError(err).message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageMeta title="프로젝트 관리" />

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#E06D53]">
            Projects · Archive
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
            프로젝트 관리
          </h1>
          <p className="mt-0.5 text-xs text-[#6E6257]">
            노출 순서(sortOrder 오름차순), 공개 및 Home 대표 여부를 관리합니다.
          </p>
        </div>
        <Link
          to="/admin/projects/new"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-4 py-2 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#E06D53]"
        >
          <Plus className="h-3.5 w-3.5" />새 프로젝트
        </Link>
      </div>

      <div className="flex gap-2">
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
          className="rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-medium text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
        >
          <option value="">유형: 전체</option>
          <option value="DEV">개발 (DEV)</option>
          <option value="INFRA">인프라 (INFRA)</option>
        </select>
      </div>

      {loading ? (
        <LoadingView />
      ) : error || !result ? (
        <ErrorView message={error || '프로젝트 목록을 불러올 수 없습니다.'} onRetry={load} />
      ) : result.data.length === 0 ? (
        <EmptyView title="등록된 프로젝트가 없습니다." description="우측 상단 '새 프로젝트'로 첫 포트폴리오를 등록해 보세요." />
      ) : (
        <>
          <div className="overflow-x-auto rounded-3xl border border-[#E8DFD3] bg-white shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8DFD3] bg-[#F4EFE6]/70 text-[#6E6257]">
                  <th className="px-5 py-3.5 font-semibold">순서</th>
                  <th className="px-4 py-3.5 font-semibold">제목</th>
                  <th className="px-4 py-3.5 font-semibold">유형</th>
                  <th className="px-4 py-3.5 font-semibold">공개</th>
                  <th className="px-4 py-3.5 font-semibold">대표</th>
                  <th className="px-4 py-3.5 font-semibold">수정일</th>
                  <th className="px-5 py-3.5 text-right font-semibold">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAE0]">
                {result.data.map((proj) => (
                  <tr key={proj.id} className="transition-colors hover:bg-[#FAF8F3]/80">
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono font-bold text-[#62574D]">
                      {proj.sortOrder}
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/admin/projects/${proj.id}/edit`}
                        className="font-semibold text-[#2B2520] hover:text-[#4F7253] hover:underline"
                      >
                        {proj.title}
                      </Link>
                      <div className="mt-0.5 font-mono text-[11px] text-[#8C7E71]">/{proj.slug}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                          proj.type === 'DEV'
                            ? 'border-[#CEE0D0] bg-[#EEF4EF] text-[#4F7253]'
                            : 'border-[#F3C8BC] bg-[#FCEEE9] text-[#B84734]'
                        }`}
                      >
                        {proj.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                          proj.visible
                            ? 'border-[#CEE0D0] bg-[#EEF4EF] text-[#4F7253]'
                            : 'border-[#E8DFD3] bg-[#F4EFE6] text-[#8C7E71]'
                        }`}
                      >
                        {proj.visible ? '공개' : '비공개'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {proj.featured ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#F5DF9F] bg-[#FEF7E2] px-2.5 py-0.5 font-semibold text-[#B37B12]">
                          <Star className="h-3 w-3 fill-[#F4C553] text-[#D99B26]" />
                          대표
                        </span>
                      ) : (
                        <span className="text-[#9B8E80]">-</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[#6E6257]">
                      {formatDate(proj.updatedAt)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2.5">
                        <Link
                          to={`/admin/projects/${proj.id}/edit`}
                          className="inline-flex items-center gap-1 font-semibold text-[#4A4038] hover:text-[#2B2520]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          수정
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(proj)}
                          className="inline-flex items-center gap-1 font-semibold text-[#B84734] hover:text-[#8E3526]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination meta={result.page} onChangePage={setPage} />
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="프로젝트를 삭제하시겠습니까?"
        description={deleteTarget ? `'${deleteTarget.title}' 프로젝트가 영구 삭제되며 복구할 수 없습니다.` : ''}
        confirmLabel="삭제"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
