import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { ErrorResponse, ProjectType } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { LoadingView } from '../../components/common/StateViews';
import { ThumbnailPicker } from '../../components/common/ThumbnailPicker';
import { MarkdownEditor } from '../../components/markdown/MarkdownEditor';

export function AdminProjectFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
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

  useEffect(() => {
    if (!isEdit || !id) return;
    adminApi
      .getProject(Number(id))
      .then((proj) => {
        setTitle(proj.title);
        setSlug(proj.slug);
        setType(proj.type);
        setSummary(proj.summary);
        setContent(proj.content);
        setTechStackInput(proj.techStack.join(', '));
        setRole(proj.role || '');
        setStartDate(proj.startDate || '');
        setEndDate(proj.endDate || '');
        setGithubUrl(proj.githubUrl || '');
        setDemoUrl(proj.demoUrl || '');
        setThumbnailId(proj.thumbnailId);
        setThumbnailUrl(proj.thumbnailUrl);
        setFeatured(proj.featured);
        setVisible(proj.visible);
        setSortOrder(String(proj.sortOrder));
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const techStack = techStackInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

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
        sortOrder: Math.max(0, Number(sortOrder) || 100),
      };
      if (isEdit && id) {
        await adminApi.updateProject(Number(id), payload);
      } else {
        await adminApi.createProject(payload);
      }
      setDirty(false);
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
          <Link
            to="/admin/projects"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2D6C5] bg-white text-[#62574D] transition-colors hover:bg-[#EFE7DA] hover:text-[#2B2520]"
            aria-label="목록으로"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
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
