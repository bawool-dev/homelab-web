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

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#5B8A68]">
            IT Lab · Posts
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
            게시글 관리
          </h1>
          <p className="mt-0.5 text-xs text-[#6E6257]">
            초안(DRAFT) 포함 전체 IT Lab 게시글과 카테고리를 관리합니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#2B2520] hover:text-[#2B2520]"
          >
            <FolderCog className="h-3.5 w-3.5" />
            카테고리 관리
          </button>
          <Link
            to="/admin/posts/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-4 py-2 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#5B8A68]"
          >
            <Plus className="h-3.5 w-3.5" />새 글 작성
          </Link>
        </div>
      </div>

      {/* 필터 */}
      <div className="flex flex-wrap gap-2.5">
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-medium text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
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
          className="rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-medium text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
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
          <div className="overflow-x-auto rounded-3xl border border-[#E8DFD3] bg-white shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8DFD3] bg-[#F4EFE6]/70 text-[#6E6257]">
                  <th className="px-5 py-3.5 font-semibold">제목</th>
                  <th className="px-4 py-3.5 font-semibold">카테고리</th>
                  <th className="px-4 py-3.5 font-semibold">상태</th>
                  <th className="px-4 py-3.5 font-semibold">발행일</th>
                  <th className="px-4 py-3.5 font-semibold">수정일</th>
                  <th className="px-5 py-3.5 text-right font-semibold">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAE0]">
                {result.data.map((post) => (
                  <tr key={post.id} className="transition-colors hover:bg-[#FAF8F3]/80">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/admin/posts/${post.id}/edit`}
                        className="font-semibold text-[#2B2520] hover:text-[#4F7253] hover:underline"
                      >
                        {post.title}
                      </Link>
                      <div className="mt-0.5 font-mono text-[11px] text-[#8C7E71]">/{post.slug}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="rounded-full bg-[#F4EFE6] px-2.5 py-0.5 font-medium text-[#4A4038]">
                        {post.category.name}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                          post.status === 'PUBLISHED'
                            ? 'border-[#CEE0D0] bg-[#EEF4EF] text-[#4F7253]'
                            : 'border-[#F5DF9F] bg-[#FEF7E2] text-[#B37B12]'
                        }`}
                      >
                        {post.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[#6E6257]">
                      {formatDate(post.publishedAt) || '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[#6E6257]">
                      {formatDate(post.updatedAt)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2.5">
                        <Link
                          to={`/admin/posts/${post.id}/edit`}
                          className="inline-flex items-center gap-1 font-semibold text-[#4A4038] hover:text-[#2B2520]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          수정
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(post)}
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
