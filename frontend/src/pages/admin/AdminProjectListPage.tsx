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

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">프로젝트 관리</h1>
          <p className="text-xs text-slate-500">노출 순서(sortOrder 오름차순), 공개 및 Home 대표 여부를 관리합니다.</p>
        </div>
        <Link
          to="/admin/projects/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />새 프로젝트
        </Link>
      </div>

      <div className="flex gap-2">
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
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
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-4 py-3 font-semibold">순서</th>
                  <th className="px-4 py-3 font-semibold">제목</th>
                  <th className="px-4 py-3 font-semibold">유형</th>
                  <th className="px-4 py-3 font-semibold">공개</th>
                  <th className="px-4 py-3 font-semibold">대표</th>
                  <th className="px-4 py-3 font-semibold">수정일</th>
                  <th className="px-4 py-3 text-right font-semibold">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {result.data.map((proj) => (
                  <tr key={proj.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-700">
                      {proj.sortOrder}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/projects/${proj.id}/edit`}
                        className="font-semibold text-slate-900 hover:underline"
                      >
                        {proj.title}
                      </Link>
                      <div className="font-mono text-[11px] text-slate-400">/{proj.slug}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-700">{proj.type}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          proj.visible
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-500'
                        }`}
                      >
                        {proj.visible ? '공개' : '비공개'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {proj.featured ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                          대표
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-500">
                      {formatDate(proj.updatedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/admin/projects/${proj.id}/edit`}
                          className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          수정
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(proj)}
                          className="inline-flex items-center gap-1 text-red-600 hover:text-red-700"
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
