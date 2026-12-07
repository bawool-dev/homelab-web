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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">카테고리 관리</h2>
            <p className="text-xs text-slate-500">게시글이 연결된 카테고리는 삭제할 수 없습니다.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4 focus:border-slate-900 focus:outline-none"
          />
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug (예: network)"
            className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs sm:col-span-4 focus:border-slate-900 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            placeholder="순서"
            className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs sm:col-span-2 focus:border-slate-900 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? '저장' : '추가'}
          </button>
        </form>

        {editingId && (
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
            <span>카테고리 수정 중 (#{editingId})</span>
            <button type="button" onClick={resetForm} className="text-slate-700 underline">
              수정 취소
            </button>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="mt-4 max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200">
          {items.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <span className="font-semibold text-slate-900">{cat.name}</span>
                <span className="ml-2 font-mono text-slate-500">{cat.slug}</span>
                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600">
                  #{cat.sortOrder} · 글 {cat.postCount}건
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleEdit(cat)}
                  className="rounded p-1 text-slate-600 hover:bg-slate-100"
                  aria-label="수정"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(cat)}
                  className="rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-40"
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
