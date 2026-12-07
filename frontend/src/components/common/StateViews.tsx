import { Link } from 'react-router-dom';
import { AlertCircle, FileSearch, Inbox } from 'lucide-react';
import { PageMeta } from './PageMeta';

export function LoadingView({ label = '불러오는 중...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-sm text-slate-500">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
      <p className="mt-3">{label}</p>
    </div>
  );
}

export function EmptyView({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <Inbox className="mx-auto h-8 w-8 text-slate-400" />
      <p className="mt-3 text-sm font-semibold text-slate-800">{title}</p>
      {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
    </div>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50/70 px-6 py-10 text-center">
      <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
      <p className="mt-3 text-sm font-semibold text-red-800">오류가 발생했습니다</p>
      <p className="mt-1 text-xs text-red-700">{message}</p>
      <div className="mt-4 flex items-center justify-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700"
          >
            다시 시도
          </button>
        )}
        <Link
          to="/"
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          Home으로 이동
        </Link>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <PageMeta title="페이지를 찾을 수 없습니다 (404)" />
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-200/80 text-slate-700">
        <FileSearch className="h-7 w-7" />
      </div>
      <p className="mt-5 font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">404 Not Found</p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900">페이지를 찾을 수 없습니다</h1>
      <p className="mt-2 text-sm text-slate-600">
        요청하신 주소가 없거나, 삭제·비공개 처리된 콘텐츠입니다.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
      >
        Home으로 돌아가기
      </Link>
    </div>
  );
}
