import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { Check, Copy, ImagePlus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { FieldErrorItem, MediaItem, PageResponse } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Pagination } from '../../components/common/Pagination';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { formatDate, formatFileSize } from '../../utils/format';

export function AdminMediaPage() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResponse<MediaItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // 2단계 삭제 모달 상태 (FR-030)
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);
  const [deleteRefs, setDeleteRefs] = useState<FieldErrorItem[]>([]);
  const [forceMode, setForceMode] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    adminApi
      .getMedia({ page, size: 20 })
      .then(setResult)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [page]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      await adminApi.uploadMedia(file);
      setPage(1);
      load();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleCopyUrl = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    } catch {
      // 클립보드 권한 없는 환경 무시
    }
  };

  const openDeleteModal = (item: MediaItem) => {
    setDeleteTarget(item);
    setDeleteRefs([]);
    setForceMode(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await adminApi.deleteMedia(deleteTarget.id, forceMode);
      setDeleteTarget(null);
      setDeleteRefs([]);
      setForceMode(false);
      load();
    } catch (err) {
      const apiErr = extractApiError(err);
      if (apiErr.code === 'MEDIA_IN_USE' && !forceMode) {
        // 1차 삭제 시 대표 이미지 사용 중 -> 참조 목록을 보여주고 force=true 2단계 확인 유도
        setDeleteRefs(apiErr.errors);
        setForceMode(true);
      } else {
        setError(apiErr.message);
        setDeleteTarget(null);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageMeta title="이미지 관리" />

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">이미지 관리</h1>
          <p className="text-xs text-slate-500">5MB 이하 jpg · png · webp · gif 업로드 및 삭제</p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <ImagePlus className="h-4 w-4" />
            {uploading ? '업로드 중...' : '이미지 업로드'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingView />
      ) : !result ? (
        <ErrorView message="이미지 목록을 불러올 수 없습니다." onRetry={load} />
      ) : result.data.length === 0 ? (
        <EmptyView title="업로드된 이미지가 없습니다." description="우측 상단 '이미지 업로드'로 이미지를 추가해 보세요." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((item) => (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <div className="aspect-video w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                  <img src={item.url} alt={item.originalName} className="h-full w-full object-cover" />
                </div>

                <div className="flex flex-1 flex-col p-3.5 text-xs">
                  <p className="truncate font-semibold text-slate-900" title={item.originalName}>
                    {item.originalName}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    {formatFileSize(item.fileSize)} · {formatDate(item.createdAt)}
                  </p>

                  <div className="mt-2">
                    {item.usedAsThumbnail ? (
                      <span className="inline-block rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                        대표 이미지 사용 중 ({item.usageCount}건)
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">대표 이미지 미사용</span>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item)}
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          복사됨
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          URL 복사
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openDeleteModal(item)}
                      className="inline-flex items-center gap-1 font-medium text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      삭제
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Pagination meta={result.page} onChangePage={setPage} />
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={forceMode ? '대표 이미지로 사용 중인 파일입니다' : '이미지를 삭제하시겠습니까?'}
        description={
          forceMode
            ? '삭제를 진행하면 아래 콘텐츠의 대표 이미지가 자동 해제(NULL)되고 디스크 파일도 영구 삭제됩니다. 본문 Markdown에 삽입된 경우에도 이미지가 표시되지 않습니다.'
            : deleteTarget
              ? `'${deleteTarget.originalName}' 파일과 DB 기록이 함께 삭제됩니다. 본문 Markdown에 삽입된 이미지일 수 있으니 확인 후 진행해 주세요.`
              : ''
        }
        confirmLabel={forceMode ? '그래도 삭제' : '삭제'}
        danger
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteRefs([]);
          setForceMode(false);
        }}
      >
        {forceMode && deleteRefs.length > 0 && (
          <ul className="max-h-40 list-disc space-y-1 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50 p-3 pl-7 text-xs text-amber-900">
            {deleteRefs.map((ref, idx) => (
              <li key={idx}>{ref.reason}</li>
            ))}
          </ul>
        )}
      </ConfirmModal>
    </div>
  );
}
