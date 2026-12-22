import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  children,
  confirmLabel = '확인',
  cancelLabel = '취소',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2520]/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-[#E8DFD3] bg-[#FAF8F3] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className={`font-display text-base font-extrabold ${danger ? 'text-[#B84734]' : 'text-[#2B2520]'}`}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-1 text-[#8C7E71] transition-colors hover:bg-[#EFE7DA] hover:text-[#2B2520]"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {description && <p className="mt-2 text-sm leading-relaxed text-[#62574D]">{description}</p>}
        {children && <div className="mt-3">{children}</div>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-semibold text-[#4A4038] transition-colors hover:bg-[#EFE7DA] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-full px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
              danger ? 'bg-[#E06D53] hover:bg-[#B84734]' : 'bg-[#2B2520] hover:bg-[#5B8A68]'
            }`}
          >
            {busy ? '처리 중...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
