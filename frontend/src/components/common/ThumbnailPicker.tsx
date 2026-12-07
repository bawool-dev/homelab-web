import { type ChangeEvent, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';

interface ThumbnailPickerProps {
  thumbnailId: number | null;
  thumbnailUrl: string | null;
  onChange: (id: number | null, url: string | null) => void;
}

export function ThumbnailPicker({ thumbnailId, thumbnailUrl, onChange }: ThumbnailPickerProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      const media = await adminApi.uploadMedia(file);
      onChange(media.id, media.url);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          {uploading ? '업로드 중...' : thumbnailId ? '대표 이미지 변경' : '대표 이미지 업로드'}
        </button>

        {thumbnailId && (
          <button
            type="button"
            onClick={() => onChange(null, null)}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            해제
          </button>
        )}
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {thumbnailUrl && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:max-w-xs">
          <img src={thumbnailUrl} alt="대표 이미지 미리보기" className="aspect-video w-full object-cover" />
        </div>
      )}
    </div>
  );
}
