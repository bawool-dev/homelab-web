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
    <div className="space-y-2.5">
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
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#7A9E7E] hover:text-[#4F7253] disabled:opacity-50"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          {uploading ? '업로드 중...' : thumbnailId ? '대표 이미지 변경' : '대표 이미지 업로드'}
        </button>

        {thumbnailId && (
          <button
            type="button"
            onClick={() => onChange(null, null)}
            className="inline-flex items-center gap-1 rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-3 py-1.5 text-xs font-semibold text-[#B84734] transition-colors hover:bg-[#F7DDD5]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            해제
          </button>
        )}
      </div>

      {error && <p className="text-xs font-semibold text-[#B84734]">{error}</p>}

      {thumbnailUrl && (
        <div className="overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#F4EFE6] sm:max-w-xs">
          <img src={thumbnailUrl} alt="대표 이미지 미리보기" className="aspect-video w-full object-cover" />
        </div>
      )}
    </div>
  );
}
