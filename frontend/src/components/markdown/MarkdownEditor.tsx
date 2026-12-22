import { type ChangeEvent, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import { MarkdownViewer } from './MarkdownViewer';

interface MarkdownEditorProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  enableImageInsert?: boolean;
}

export function MarkdownEditor({
  value,
  onChange,
  placeholder = 'Markdown 형식으로 본문을 작성하세요...',
  minHeightClass = 'min-h-[320px]',
  enableImageInsert = true,
}: MarkdownEditorProps) {
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(value ? `${value}\n${snippet}\n` : snippet);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const updated = value.slice(0, start) + snippet + value.slice(end);
    onChange(updated);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleImageSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    try {
      const media = await adminApi.uploadMedia(file);
      const alt = media.originalName.replace(/\.[^.]+$/, '');
      insertAtCursor(`\n![${alt}](${media.url})\n`);
    } catch (err) {
      setUploadError(extractApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E2D6C5] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD3] bg-[#F4EFE6]/70 px-3.5 py-2.5">
        <div className="flex items-center gap-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('edit')}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              mobileTab === 'edit' ? 'bg-[#2B2520] text-[#FAF7F2]' : 'text-[#62574D]'
            }`}
          >
            편집
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              mobileTab === 'preview' ? 'bg-[#2B2520] text-[#FAF7F2]' : 'text-[#62574D]'
            }`}
          >
            미리보기
          </button>
        </div>

        <span className="hidden text-xs font-semibold text-[#62574D] lg:inline">
          Markdown 편집 / 실시간 미리보기
        </span>

        {enableImageInsert && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
              onChange={handleImageSelect}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C5] bg-white px-3 py-1 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#7A9E7E] hover:text-[#4F7253] disabled:opacity-50"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {uploading ? '업로드 중...' : '본문 이미지 삽입'}
            </button>
          </div>
        )}
      </div>

      {uploadError && (
        <div className="border-b border-[#F3C8BC] bg-[#FCEEE9] px-3.5 py-2 text-xs font-semibold text-[#B84734]">
          {uploadError}
        </div>
      )}

      <div className="grid grid-cols-1 divide-y divide-[#E8DFD3] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <div className={mobileTab === 'preview' ? 'hidden lg:block' : 'block'}>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={`${minHeightClass} w-full resize-y bg-white p-4 font-mono text-sm leading-relaxed text-[#2B2520] placeholder:text-[#9B8E80] focus:outline-none`}
          />
        </div>
        <div className={`${mobileTab === 'edit' ? 'hidden lg:block' : 'block'} ${minHeightClass} overflow-y-auto bg-[#FAF8F3]/60 p-4`}>
          {value.trim() ? (
            <MarkdownViewer content={value} className="prose-sm" />
          ) : (
            <p className="text-xs text-[#9B8E80]">미리보기가 여기에 표시됩니다.</p>
          )}
        </div>
      </div>
    </div>
  );
}
