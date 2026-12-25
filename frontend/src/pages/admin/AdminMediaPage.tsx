import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { Check, Copy, ImagePlus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { FieldErrorItem, MediaItem, PageResponse } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Pagination } from '../../components/common/Pagination';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { copyTextToClipboard } from '../../utils/clipboard';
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
  const requestSeqRef = useRef(0);

  const load = (targetPage = page) => {
    const reqId = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    adminApi
      .getMedia({ page: targetPage, size: 20 })
      .then((res) => {
        if (reqId !== requestSeqRef.current) return;
        setResult(res);
      })
      .catch((err) => {
        if (reqId !== requestSeqRef.current) return;
        setError(extractApiError(err).message);
      })
      .finally(() => {
        if (reqId === requestSeqRef.current) {
          setLoading(false);
        }
      });
  };

  useEffect(() => {
    load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      await adminApi.uploadMedia(file);
      if (page === 1) {
        load(1);
      } else {
        setPage(1);
      }
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const handleCopyUrl = async (item: MediaItem) => {
    const ok = await copyTextToClipboard(item.url);
    if (ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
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
      if (result && result.data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        load(page);
      }
    } catch (err) {
      const apiErr = extractApiError(err);
      if (apiErr.code === 'MEDIA_IN_USE' && !forceMode) {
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

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#8C7E71]">
            Assets · Media Library
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
            이미지 관리
          </h1>
          <p className="mt-0.5 text-xs text-[#6E6257]">
            5MB 이하 jpg · png · webp · gif 업로드 및 안전한 2단계 삭제
          </p>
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
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-4 py-2 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#5B8A68] disabled:opacity-50"
          >
            <ImagePlus className="h-4 w-4" />
            {uploading ? '업로드 중...' : '이미지 업로드'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] px-4 py-3 text-xs font-semibold text-[#B84734]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingView />
      ) : !result ? (
        <ErrorView message="이미지 목록을 불러올 수 없습니다." onRetry={() => load(page)} />
      ) : result.data.length === 0 ? (
        <EmptyView title="업로드된 이미지가 없습니다." description="우측 상단 '이미지 업로드'로 이미지를 추가해 보세요." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((item) => (
              <div
                key={item.id}
                className="cozy-card flex flex-col overflow-hidden rounded-3xl"
              >
                <div className="aspect-video w-full overflow-hidden border-b border-[#F1EAE0] bg-[#F4EFE6]">
                  <img src={item.url} alt={item.originalName} className="h-full w-full object-cover" />
                </div>

                <div className="flex flex-1 flex-col p-4 text-xs">
                  <p className="truncate font-bold text-[#2B2520]" title={item.originalName}>
                    {item.originalName}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#8C7E71]">
                    {formatFileSize(item.fileSize)} · {formatDate(item.createdAt)}
                  </p>

                  <div className="mt-2.5">
                    {item.usedAsThumbnail ? (
                      <span className="inline-block rounded-full border border-[#F5DF9F] bg-[#FEF7E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#B37B12]">
                        대표 이미지 사용 중 ({item.usageCount}건)
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#9B8E80]">대표 이미지 미사용</span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F1EAE0] pt-3">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(item)}
                      className="inline-flex items-center gap-1 font-semibold text-[#4A4038] hover:text-[#2B2520]"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#4F7253]" />
                          <span className="text-[#4F7253]">복사됨</span>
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
                      className="inline-flex items-center gap-1 font-semibold text-[#B84734] hover:text-[#8E3526]"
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
          <ul className="max-h-40 list-disc space-y-1 overflow-y-auto rounded-2xl border border-[#F5DF9F] bg-[#FEF7E2] p-3 pl-7 text-xs text-[#8A5D0A]">
            {deleteRefs.map((ref, idx) => (
              <li key={idx}>{ref.reason}</li>
            ))}
          </ul>
        )}
      </ConfirmModal>
    </div>
  );
}
