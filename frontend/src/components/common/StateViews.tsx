import { Link } from 'react-router-dom';
import { AlertCircle, FileSearch, Inbox } from 'lucide-react';
import { PageMeta } from './PageMeta';

export function LoadingView({ label = '불러오는 중...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-sm text-[#6E6257]">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E2D6C5] border-t-[#5B8A68]" />
      <p className="mt-3 font-medium">{label}</p>
    </div>
  );
}

export function EmptyView({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-[#D5C7B6] bg-white/90 px-6 py-14 text-center">
      <Inbox className="mx-auto h-8 w-8 text-[#9B8E80]" />
      <p className="mt-3 text-sm font-semibold text-[#2B2520]">{title}</p>
      {description && <p className="mt-1 text-xs text-[#6E6257]">{description}</p>}
    </div>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-3xl border border-[#F3C8BC] bg-[#FCEEE9]/80 px-6 py-10 text-center">
      <AlertCircle className="mx-auto h-8 w-8 text-[#E06D53]" />
      <p className="mt-3 text-sm font-bold text-[#B84734]">오류가 발생했습니다</p>
      <p className="mt-1 text-xs text-[#8E3526]">{message}</p>
      <div className="mt-4 flex items-center justify-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full bg-[#E06D53] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B84734]"
          >
            다시 시도
          </button>
        )}
        <Link
          to="/"
          className="rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-semibold text-[#4A4038] transition-colors hover:bg-[#FAF7F2]"
        >
          Home으로 이동
        </Link>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <PageMeta title="페이지를 찾을 수 없습니다 (404)" />
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E8DFD3] bg-[#F4EFE6] text-[#62574D]">
        <FileSearch className="h-7 w-7" />
      </div>
      <p className="mt-5 font-mono text-xs font-semibold uppercase tracking-widest text-[#8C7E71]">
        404 Not Found
      </p>
      <h1 className="mt-1 font-display text-2xl font-extrabold text-[#2B2520]">
        페이지를 찾을 수 없습니다
      </h1>
      <p className="mt-2 text-sm text-[#6E6257]">
        요청하신 주소가 없거나, 삭제·비공개 처리된 콘텐츠입니다.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center justify-center rounded-full bg-[#2B2520] px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] transition-colors hover:bg-[#5B8A68]"
      >
        Home으로 돌아가기
      </Link>
    </div>
  );
}
