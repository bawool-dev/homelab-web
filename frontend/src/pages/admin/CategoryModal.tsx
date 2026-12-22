import { type FormEvent, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { CategoryData } from '../../types/api';

interface CategoryModalProps {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export function CategoryModal({ open, onClose, onChanged }: CategoryModalProps) {
  const [items, setItems] = useState<CategoryData[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [sortOrder, setSortOrder] = useState('100');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    adminApi
      .getCategories()
      .then(setItems)
      .catch((err) => setError(extractApiError(err).message));
  };

  useEffect(() => {
    if (open) {
      setError(null);
      resetForm();
      load();
    }
  }, [open]);

  if (!open) return null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setSortOrder('100');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const payload = {
      name: name.trim(),
      slug: slug.trim().toLowerCase(),
      sortOrder: Math.max(0, Number(sortOrder) || 0),
    };
    try {
      if (editingId) {
        await adminApi.updateCategory(editingId, payload);
      } else {
        await adminApi.createCategory(payload);
      }
      resetForm();
      load();
      onChanged();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (cat: CategoryData) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setSortOrder(String(cat.sortOrder));
    setError(null);
  };

  const handleDelete = async (cat: CategoryData) => {
    setBusy(true);
    setError(null);
    try {
      await adminApi.deleteCategory(cat.id);
      if (editingId === cat.id) resetForm();
      load();
      onChanged();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2520]/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-3xl border border-[#E8DFD3] bg-[#FAF8F3] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8DFD3] pb-3.5">
          <div>
            <h2 className="font-display text-base font-extrabold text-[#2B2520]">카테고리 관리</h2>
            <p className="text-xs text-[#6E6257]">게시글이 연결된 카테고리는 삭제할 수 없습니다.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#8C7E71] transition-colors hover:bg-[#EFE7DA] hover:text-[#2B2520]"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름 (예: 네트워크)"
            className="rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none sm:col-span-4"
          />
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug (예: network)"
            className="rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 font-mono text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none sm:col-span-4"
          />
          <input
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            placeholder="순서"
            className="rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 font-mono text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none sm:col-span-2"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1 rounded-full bg-[#2B2520] px-3 py-2 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#5B8A68] disabled:opacity-50 sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? '저장' : '추가'}
          </button>
        </form>

        {editingId && (
          <div className="mt-2 flex items-center justify-between text-xs text-[#6E6257]">
            <span>카테고리 수정 중 (#{editingId})</span>
            <button type="button" onClick={resetForm} className="font-semibold text-[#4F7253] underline">
              수정 취소
            </button>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] px-3.5 py-2 text-xs font-semibold text-[#B84734]">
            {error}
          </div>
        )}

        <div className="mt-4 max-h-64 divide-y divide-[#F1EAE0] overflow-y-auto rounded-2xl border border-[#E8DFD3] bg-white">
          {items.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-[#2B2520]">{cat.name}</span>
                <span className="ml-2 font-mono text-[#8C7E71]">{cat.slug}</span>
                <span className="ml-2 rounded-full bg-[#F4EFE6] px-2 py-0.5 font-mono text-[11px] text-[#62574D]">
                  #{cat.sortOrder} · 글 {cat.postCount}건
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleEdit(cat)}
                  className="rounded-full p-1.5 text-[#62574D] hover:bg-[#EFE7DA] hover:text-[#2B2520]"
                  aria-label="수정"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(cat)}
                  className="rounded-full p-1.5 text-[#B84734] hover:bg-[#FCEEE9] disabled:opacity-40"
                  aria-label="삭제"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
