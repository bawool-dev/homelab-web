import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderCog, Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { CategoryData, PageResponse, PostSummary } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Pagination } from '../../components/common/Pagination';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { CategoryModal } from './CategoryModal';
import { formatDate } from '../../utils/format';

export function AdminPostListPage() {
  const [status, setStatus] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [result, setResult] = useState<PageResponse<PostSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PostSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = () => {
    adminApi.getCategories().then(setCategories).catch(() => {});
  };

  const loadPosts = () => {
    setLoading(true);
    setError(null);
    adminApi
      .getPosts({
        status: status || undefined,
        categoryId: categoryId ? Number(categoryId) : undefined,
        page,
        size: 10,
      })
      .then(setResult)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadPosts();
  }, [status, categoryId, page]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.deletePost(deleteTarget.id);
      setDeleteTarget(null);
      loadPosts();
      loadCategories();
    } catch (err) {
      setError(extractApiError(err).message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageMeta title="게시글 관리" />

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">게시글 관리</h1>
          <p className="text-xs text-slate-500">초안(DRAFT) 포함 전체 IT Lab 게시글을 관리합니다.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FolderCog className="h-4 w-4" />
            카테고리 관리
          </button>
          <Link
            to="/admin/posts/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />새 글 작성
          </Link>
        </div>
      </div>

      {/* 필터 */}
      <div className="flex flex-wrap gap-2">
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        >
          <option value="">상태: 전체</option>
          <option value="PUBLISHED">발행 (PUBLISHED)</option>
          <option value="DRAFT">초안 (DRAFT)</option>
        </select>

        <select
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        >
          <option value="">카테고리: 전체</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name} ({cat.postCount})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingView />
      ) : error || !result ? (
        <ErrorView message={error || '게시글 목록을 불러올 수 없습니다.'} onRetry={loadPosts} />
      ) : result.data.length === 0 ? (
        <EmptyView title="게시글이 없습니다." description="우측 상단 '새 글 작성'으로 첫 글을 등록해 보세요." />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-4 py-3 font-semibold">제목</th>
                  <th className="px-4 py-3 font-semibold">카테고리</th>
                  <th className="px-4 py-3 font-semibold">상태</th>
                  <th className="px-4 py-3 font-semibold">발행일</th>
                  <th className="px-4 py-3 font-semibold">수정일</th>
                  <th className="px-4 py-3 text-right font-semibold">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {result.data.map((post) => (
                  <tr key={post.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/posts/${post.id}/edit`}
                        className="font-semibold text-slate-900 hover:underline"
                      >
                        {post.title}
                      </Link>
                      <div className="font-mono text-[11px] text-slate-400">/{post.slug}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{post.category.name}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          post.status === 'PUBLISHED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {post.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-500">
                      {formatDate(post.publishedAt) || '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-500">
                      {formatDate(post.updatedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/admin/posts/${post.id}/edit`}
                          className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          수정
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(post)}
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

      <CategoryModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        onChanged={() => {
          loadCategories();
          loadPosts();
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="게시글을 삭제하시겠습니까?"
        description={deleteTarget ? `'${deleteTarget.title}' 게시글이 영구 삭제되며 복구할 수 없습니다.` : ''}
        confirmLabel="삭제"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
