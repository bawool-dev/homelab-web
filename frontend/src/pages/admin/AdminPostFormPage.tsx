import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCcw, Save, Send } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { CategoryData, ErrorResponse, PostStatus } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { LoadingView } from '../../components/common/StateViews';
import { ThumbnailPicker } from '../../components/common/ThumbnailPicker';
import { MarkdownEditor } from '../../components/markdown/MarkdownEditor';

interface PostFormDraft {
  title: string;
  slug: string;
  categoryId: string;
  summary: string;
  content: string;
  thumbnailId: number | null;
  thumbnailUrl: string | null;
}

function suggestSlug(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (ascii.length >= 3) return ascii.slice(0, 80).replace(/-+$/g, '');
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `post-${stamp}-${Math.floor(100 + Math.random() * 900)}`;
}

export function AdminPostFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const draftKey = isEdit && id ? `bwlab_draft_post_${id}` : 'bwlab_draft_post_new';

  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [error, setError] = useState<ErrorResponse | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [categoryId, setCategoryId] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [thumbnailId, setThumbnailId] = useState<number | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);

  const loadInitial = async (ignoreDraft = false) => {
    setLoading(true);
    setError(null);
    try {
      const cats = await adminApi.getCategories();
      setCategories(cats);
      let serverValues: PostFormDraft = {
        title: '',
        slug: '',
        categoryId: cats.length > 0 ? String(cats[0].id) : '',
        summary: '',
        content: '',
        thumbnailId: null,
        thumbnailUrl: null,
      };
      if (isEdit && id) {
        const post = await adminApi.getPost(Number(id));
        serverValues = {
          title: post.title,
          slug: post.slug,
          categoryId: String(post.category.id),
          summary: post.summary || '',
          content: post.content,
          thumbnailId: post.thumbnailId,
          thumbnailUrl: post.thumbnailUrl,
        };
      }

      if (!ignoreDraft) {
        try {
          const rawDraft = sessionStorage.getItem(draftKey);
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft) as Partial<PostFormDraft>;
            setTitle(parsed.title ?? serverValues.title);
            setSlug(parsed.slug ?? serverValues.slug);
            setSlugTouched(Boolean(parsed.slug) || isEdit);
            setCategoryId(parsed.categoryId ?? serverValues.categoryId);
            setSummary(parsed.summary ?? serverValues.summary);
            setContent(parsed.content ?? serverValues.content);
            setThumbnailId(parsed.thumbnailId ?? serverValues.thumbnailId);
            setThumbnailUrl(parsed.thumbnailUrl ?? serverValues.thumbnailUrl);
            setDirty(true);
            setRestoredDraft(true);
            return;
          }
        } catch {
          // ignore malformed draft
        }
      }

      setTitle(serverValues.title);
      setSlug(serverValues.slug);
      setSlugTouched(isEdit);
      setCategoryId(serverValues.categoryId);
      setSummary(serverValues.summary);
      setContent(serverValues.content);
      setThumbnailId(serverValues.thumbnailId);
      setThumbnailUrl(serverValues.thumbnailUrl);
      setDirty(false);
      setRestoredDraft(false);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInitial(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit, draftKey]);

  useEffect(() => {
    if (loading || !dirty) return;
    try {
      const draft: PostFormDraft = {
        title,
        slug,
        categoryId,
        summary,
        content,
        thumbnailId,
        thumbnailUrl,
      };
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // sessionStorage quota / private mode
    }
  }, [loading, dirty, draftKey, title, slug, categoryId, summary, content, thumbnailId, thumbnailUrl]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const clearDraft = () => {
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
  };

  const handleDiscardDraft = () => {
    clearDraft();
    void loadInitial(true);
  };

  const handleBackToList = () => {
    if (
      dirty &&
      !window.confirm(
        '저장하지 않은 변경 내용이 있습니다. 목록으로 이동할까요?\n(임시 저장본은 브라우저 탭을 닫기 전까지 유지됩니다.)',
      )
    ) {
      return;
    }
    navigate('/admin/posts');
  };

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
      clearDraft();
      setDirty(false);
      setRestoredDraft(false);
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
          <button
            type="button"
            onClick={handleBackToList}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2D6C5] bg-white text-[#62574D] transition-colors hover:bg-[#EFE7DA] hover:text-[#2B2520]"
            aria-label="목록으로"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#5B8A68]">
              IT Lab Editor
            </p>
            <h1 className="font-display text-xl font-extrabold text-[#2B2520]">
              {isEdit ? '게시글 수정' : '새 게시글 작성'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('DRAFT')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#2B2520] hover:text-[#2B2520] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            초안 저장
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('PUBLISHED')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-4 py-2 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#5B8A68] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            발행하기
          </button>
        </div>
      </div>

      {restoredDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFC78B] bg-[#FBF4E2] px-4 py-3 text-xs text-[#6B531B]">
          <span>세션 만료 또는 이탈 전에 작성하던 임시 저장 내용을 복원했습니다.</span>
          <button
            type="button"
            onClick={handleDiscardDraft}
            className="inline-flex items-center gap-1 rounded-full border border-[#DFC78B] bg-white px-3 py-1 font-semibold text-[#6B531B] transition-colors hover:bg-[#F5E7C4]"
          >
            <RotateCcw className="h-3 w-3" />
            임시 저장 지우기
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] p-4 text-xs text-[#B84734]">
          <p className="font-bold">{error.message}</p>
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

      <div className="space-y-5 rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">제목 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="예: Proxmox VE Ubuntu VM 초기 세팅"
              className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">
              Slug * <span className="font-normal text-[#8C7E71]">(영문 소문자·숫자·하이픈)</span>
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
              className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-3.5 py-2.5 font-mono text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">카테고리 *</label>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setDirty(true);
              }}
              className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">요약 (목록 카드·검색·SEO)</label>
            <input
              type="text"
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                setDirty(true);
              }}
              placeholder="게시글 핵심 요약 1~2문장"
              className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#4A4038]">대표 이미지 (선택)</label>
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
          <label className="mb-1.5 block text-xs font-semibold text-[#4A4038]">본문 (Markdown) *</label>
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
