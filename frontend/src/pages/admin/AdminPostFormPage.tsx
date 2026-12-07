import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Send } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { CategoryData, ErrorResponse, PostStatus } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { LoadingView } from '../../components/common/StateViews';
import { ThumbnailPicker } from '../../components/common/ThumbnailPicker';
import { MarkdownEditor } from '../../components/markdown/MarkdownEditor';

function suggestSlug(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  if (ascii.length >= 3) return ascii.slice(0, 80);
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `post-${stamp}-${Math.floor(100 + Math.random() * 900)}`;
}

export function AdminPostFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<ErrorResponse | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [categoryId, setCategoryId] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [thumbnailId, setThumbnailId] = useState<number | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      try {
        const cats = await adminApi.getCategories();
        setCategories(cats);
        if (isEdit && id) {
          const post = await adminApi.getPost(Number(id));
          setTitle(post.title);
          setSlug(post.slug);
          setCategoryId(String(post.category.id));
          setSummary(post.summary || '');
          setContent(post.content);
          setThumbnailId(post.thumbnailId);
          setThumbnailUrl(post.thumbnailUrl);
        } else if (cats.length > 0) {
          setCategoryId(String(cats[0].id));
        }
      } catch (err) {
        setError(extractApiError(err));
      } finally {
        setLoading(false);
      }
    };
    void init();
  }, [id, isEdit]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    setDirty(true);
    if (!slugTouched) {
      setSlug(suggestSlug(val));
    }
  };

  const handleSave = async (status: PostStatus) => {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim().toLowerCase(),
        categoryId: Number(categoryId),
        summary: summary.trim() || null,
        content,
        thumbnailId,
        status,
      };
      if (isEdit && id) {
        await adminApi.updatePost(Number(id), payload);
      } else {
        await adminApi.createPost(payload);
      }
      setDirty(false);
      navigate('/admin/posts');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingView />;

  return (
    <div className="space-y-5">
      <PageMeta title={isEdit ? '게시글 수정' : '새 게시글 작성'} />

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/posts"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            aria-label="목록으로"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-xl font-bold text-slate-900">{isEdit ? '게시글 수정' : '새 게시글 작성'}</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('DRAFT')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            초안 저장
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('PUBLISHED')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            발행하기
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <p className="font-semibold">{error.message}</p>
          {error.errors.length > 0 && (
            <ul className="mt-1.5 list-disc pl-4">
              {error.errors.map((fe, idx) => (
                <li key={idx}>
                  <span className="font-mono font-semibold">{fe.field}</span>: {fe.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">제목 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="예: Proxmox VE Ubuntu VM 초기 세팅"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Slug * <span className="font-normal text-slate-400">(영문 소문자·숫자·하이픈)</span>
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
                setSlugTouched(true);
                setDirty(true);
              }}
              placeholder="proxmox-vm-setup"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">카테고리 *</label>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">요약 (목록 카드·검색·SEO)</label>
            <input
              type="text"
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                setDirty(true);
              }}
              placeholder="게시글 핵심 요약 1~2문장"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">대표 이미지 (선택)</label>
          <ThumbnailPicker
            thumbnailId={thumbnailId}
            thumbnailUrl={thumbnailUrl}
            onChange={(nextId, nextUrl) => {
              setThumbnailId(nextId);
              setThumbnailUrl(nextUrl);
              setDirty(true);
            }}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">본문 (Markdown) *</label>
          <MarkdownEditor
            value={content}
            onChange={(val) => {
              setContent(val);
              setDirty(true);
            }}
          />
        </div>
      </div>
    </div>
  );
}
