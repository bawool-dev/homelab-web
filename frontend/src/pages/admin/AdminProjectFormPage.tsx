import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { ErrorResponse, ProjectType } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { LoadingView } from '../../components/common/StateViews';
import { ThumbnailPicker } from '../../components/common/ThumbnailPicker';
import { MarkdownEditor } from '../../components/markdown/MarkdownEditor';

interface ProjectFormDraft {
  title: string;
  slug: string;
  type: ProjectType;
  summary: string;
  content: string;
  techStackInput: string;
  role: string;
  startDate: string;
  endDate: string;
  githubUrl: string;
  demoUrl: string;
  thumbnailId: number | null;
  thumbnailUrl: string | null;
  featured: boolean;
  visible: boolean;
  sortOrder: string;
}

export function AdminProjectFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const draftKey = isEdit && id ? `bwlab_draft_project_${id}` : 'bwlab_draft_project_new';

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [error, setError] = useState<ErrorResponse | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [type, setType] = useState<ProjectType>('DEV');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [techStackInput, setTechStackInput] = useState('');
  const [role, setRole] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [thumbnailId, setThumbnailId] = useState<number | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [featured, setFeatured] = useState(false);
  const [visible, setVisible] = useState(false);
  const [sortOrder, setSortOrder] = useState('100');

  const applyDraftValues = (v: ProjectFormDraft) => {
    setTitle(v.title);
    setSlug(v.slug);
    setType(v.type);
    setSummary(v.summary);
    setContent(v.content);
    setTechStackInput(v.techStackInput);
    setRole(v.role);
    setStartDate(v.startDate);
    setEndDate(v.endDate);
    setGithubUrl(v.githubUrl);
    setDemoUrl(v.demoUrl);
    setThumbnailId(v.thumbnailId);
    setThumbnailUrl(v.thumbnailUrl);
    setFeatured(v.featured);
    setVisible(v.visible);
    setSortOrder(v.sortOrder);
  };

  const loadInitial = async (ignoreDraft = false) => {
    setLoading(true);
    setError(null);
    try {
      let serverValues: ProjectFormDraft = {
        title: '',
        slug: '',
        type: 'DEV',
        summary: '',
        content: '',
        techStackInput: '',
        role: '',
        startDate: '',
        endDate: '',
        githubUrl: '',
        demoUrl: '',
        thumbnailId: null,
        thumbnailUrl: null,
        featured: false,
        visible: false,
        sortOrder: '100',
      };
      if (isEdit && id) {
        const proj = await adminApi.getProject(Number(id));
        serverValues = {
          title: proj.title,
          slug: proj.slug,
          type: proj.type,
          summary: proj.summary,
          content: proj.content,
          techStackInput: proj.techStack.join(', '),
          role: proj.role || '',
          startDate: proj.startDate || '',
          endDate: proj.endDate || '',
          githubUrl: proj.githubUrl || '',
          demoUrl: proj.demoUrl || '',
          thumbnailId: proj.thumbnailId,
          thumbnailUrl: proj.thumbnailUrl,
          featured: proj.featured,
          visible: proj.visible,
          sortOrder: String(proj.sortOrder),
        };
      }

      if (!ignoreDraft) {
        try {
          const rawDraft = sessionStorage.getItem(draftKey);
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft) as Partial<ProjectFormDraft>;
            applyDraftValues({ ...serverValues, ...parsed });
            setDirty(true);
            setRestoredDraft(true);
            return;
          }
        } catch {
          // ignore malformed draft
        }
      }

      applyDraftValues(serverValues);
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
      const draft: ProjectFormDraft = {
        title,
        slug,
        type,
        summary,
        content,
        techStackInput,
        role,
        startDate,
        endDate,
        githubUrl,
        demoUrl,
        thumbnailId,
        thumbnailUrl,
        featured,
        visible,
        sortOrder,
      };
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // sessionStorage quota / private mode
    }
  }, [
    loading,
    dirty,
    draftKey,
    title,
    slug,
    type,
    summary,
    content,
    techStackInput,
    role,
    startDate,
    endDate,
    githubUrl,
    demoUrl,
    thumbnailId,
    thumbnailUrl,
    featured,
    visible,
    sortOrder,
  ]);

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
    navigate('/admin/projects');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const techStack = techStackInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const parsedSortOrder = sortOrder.trim() === '' ? 100 : Number(sortOrder);
    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim().toLowerCase(),
        type,
        summary: summary.trim(),
        content,
        techStack,
        role: role.trim() || null,
        startDate: startDate || null,
        endDate: endDate || null,
        githubUrl: githubUrl.trim() || null,
        demoUrl: demoUrl.trim() || null,
        thumbnailId,
        featured,
        visible,
        sortOrder: Number.isFinite(parsedSortOrder) ? Math.max(0, parsedSortOrder) : 100,
      };
      if (isEdit && id) {
        await adminApi.updateProject(Number(id), payload);
      } else {
        await adminApi.createProject(payload);
      }
      clearDraft();
      setDirty(false);
      setRestoredDraft(false);
      navigate('/admin/projects');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingView />;

  const inputClass =
    'mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <PageMeta title={isEdit ? '프로젝트 수정' : '새 프로젝트 등록'} />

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
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E06D53]">
              Project Editor
            </p>
            <h1 className="font-display text-xl font-extrabold text-[#2B2520]">
              {isEdit ? '프로젝트 수정' : '새 프로젝트 등록'}
            </h1>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-5 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#E06D53] disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? '저장 중...' : '저장하기'}
        </button>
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
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">
              Slug * <span className="font-normal text-[#8C7E71]">(영문 소문자·숫자·하이픈)</span>
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
                setDirty(true);
              }}
              placeholder="homelab-web"
              className={`${inputClass} font-mono`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">유형 *</label>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value as ProjectType);
                setDirty(true);
              }}
              className={inputClass}
            >
              <option value="DEV">개발 (DEV)</option>
              <option value="INFRA">인프라 (INFRA)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">담당 역할</label>
            <input
              type="text"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setDirty(true);
              }}
              placeholder="예: 기획·백엔드·인프라 단독 구축"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A4038]">한 줄 요약 *</label>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                setDirty(true);
              }}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A4038]">기술 스택 (쉼표 `,`로 구분)</label>
            <input
              type="text"
              value={techStackInput}
              onChange={(e) => {
                setTechStackInput(e.target.value);
                setDirty(true);
              }}
              placeholder="Java 21, Spring Boot 3, MariaDB 11.4, React"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">시작일</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDirty(true);
              }}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">종료일 (비우면 '진행 중')</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDirty(true);
              }}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">GitHub URL</label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => {
                setGithubUrl(e.target.value);
                setDirty(true);
              }}
              placeholder="https://github.com/..."
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">Demo URL</label>
            <input
              type="url"
              value={demoUrl}
              onChange={(e) => {
                setDemoUrl(e.target.value);
                setDirty(true);
              }}
              placeholder="https://..."
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F3] p-4 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#2B2520]">
            <input
              type="checkbox"
              checked={visible}
              onChange={(e) => {
                setVisible(e.target.checked);
                setDirty(true);
              }}
              className="h-4 w-4 rounded accent-[#5B8A68]"
            />
            공개 노출 (visible)
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#2B2520]">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => {
                setFeatured(e.target.checked);
                setDirty(true);
              }}
              className="h-4 w-4 rounded accent-[#E06D53]"
            />
            Home 대표 프로젝트 (featured)
          </label>

          <label className="inline-flex items-center gap-2 font-semibold text-[#2B2520]">
            노출 순서 (작을수록 상단):
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value);
                setDirty(true);
              }}
              className="w-20 rounded-xl border border-[#E2D6C5] bg-white px-2.5 py-1 font-mono text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
            />
          </label>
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
          <label className="mb-1.5 block text-xs font-semibold text-[#4A4038]">상세 본문 (Markdown) *</label>
          <MarkdownEditor
            value={content}
            onChange={(val) => {
              setContent(val);
              setDirty(true);
            }}
          />
        </div>
      </div>
    </form>
  );
}
