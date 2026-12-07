import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PageMeta } from '../../types/api';

interface PaginationProps {
  meta: PageMeta;
  onChangePage: (page: number) => void;
}

export function Pagination({ meta, onChangePage }: PaginationProps) {
  if (meta.totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, meta.page - 2);
  const end = Math.min(meta.totalPages, meta.page + 2);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  return (
    <nav className="mt-8 flex items-center justify-center gap-1.5" aria-label="페이지네이션">
      <button
        type="button"
        disabled={!meta.hasPrevious}
        onClick={() => onChangePage(meta.page - 1)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="이전 페이지"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {pages.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChangePage(p)}
          className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm font-medium ${
            p === meta.page
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
          }`}
          aria-current={p === meta.page ? 'page' : undefined}
        >
          {p}
        </button>
      ))}

      <button
        type="button"
        disabled={!meta.hasNext}
        onClick={() => onChangePage(meta.page + 1)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="다음 페이지"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
