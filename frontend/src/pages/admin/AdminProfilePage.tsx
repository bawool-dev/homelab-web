import { type FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Save, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { CoreCompetency, ErrorResponse } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { LoadingView } from '../../components/common/StateViews';
import { MarkdownEditor } from '../../components/markdown/MarkdownEditor';

interface EditableSkillGroup {
  category: string;
  itemsText: string;
}

export function AdminProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<ErrorResponse | null>(null);

  const [name, setName] = useState('');
  const [headline, setHeadline] = useState('');
  const [coreCompetencies, setCoreCompetencies] = useState<CoreCompetency[]>([]);
  const [intro, setIntro] = useState('');
  const [career, setCareer] = useState('');
  const [skills, setSkills] = useState<EditableSkillGroup[]>([]);
  const [email, setEmail] = useState('');
  const [githubUrl, setGithubUrl] = useState('');

  useEffect(() => {
    adminApi
      .getProfile()
      .then((profile) => {
        setName(profile.name);
        setHeadline(profile.headline);
        setCoreCompetencies(profile.coreCompetencies);
        setIntro(profile.intro);
        setCareer(profile.career);
        setSkills(
          profile.skills.map((g) => ({
            category: g.category,
            itemsText: g.items.join(', '),
          })),
        );
        setEmail(profile.email || '');
        setGithubUrl(profile.githubUrl || '');
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    setError(null);

    try {
      await adminApi.updateProfile({
        name: name.trim(),
        headline: headline.trim(),
        coreCompetencies: coreCompetencies.map((c) => ({
          title: c.title.trim(),
          description: c.description.trim(),
        })),
        intro,
        career,
        skills: skills.map((g) => ({
          category: g.category.trim(),
          items: g.itemsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        })),
        email: email.trim() || null,
        githubUrl: githubUrl.trim() || null,
      });
      setSavedBanner(true);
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
    <form onSubmit={handleSubmit} className="space-y-6">
      <PageMeta title="프로필 관리" />

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#D99B26]">
            About · Profile
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
            프로필 관리
          </h1>
          <p className="mt-0.5 text-xs text-[#6E6257]">
            저장 즉시 Home(/)과 About(/about) 화면에 반영됩니다.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-5 py-2.5 text-xs font-semibold text-[#FAF7F2] shadow-2xs transition-colors hover:bg-[#5B8A68] disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? '저장 중...' : '저장하기'}
        </button>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#CEE0D0] bg-[#EEF4EF] px-4 py-3 text-xs font-semibold text-[#4F7253]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          프로필이 저장되었습니다. Home과 About에서 변경 사항을 확인할 수 있습니다.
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

      {/* 기본 정보 & 연락처 */}
      <section className="space-y-4 rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <h2 className="font-display text-sm font-extrabold text-[#2B2520]">기본 정보 · 연락처</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">이름 *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A4038]">이메일 (비우면 숨김)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A4038]">한 줄 소개 (headline) *</label>
            <input
              type="text"
              required
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A4038]">GitHub URL (비우면 숨김)</label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/bawool-dev"
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Home 핵심 역량 (1~5개) */}
      <section className="space-y-3 rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#2B2520]">Home 핵심 역량 (1~5개)</h2>
            <p className="text-xs text-[#6E6257]">핵심 역량 항목을 관리합니다.</p>
          </div>
          <button
            type="button"
            disabled={coreCompetencies.length >= 5}
            onClick={() => setCoreCompetencies([...coreCompetencies, { title: '', description: '' }])}
            className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#2B2520] hover:text-[#2B2520] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            역량 추가
          </button>
        </div>

        <div className="space-y-2.5">
          {coreCompetencies.map((item, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 gap-2 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F3] p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                required
                value={item.title}
                onChange={(e) => {
                  const next = [...coreCompetencies];
                  next[idx] = { ...next[idx], title: e.target.value };
                  setCoreCompetencies(next);
                }}
                placeholder="역량 제목"
                className="rounded-xl border border-[#E2D6C5] bg-white px-3 py-1.5 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none sm:col-span-4"
              />
              <input
                type="text"
                required
                value={item.description}
                onChange={(e) => {
                  const next = [...coreCompetencies];
                  next[idx] = { ...next[idx], description: e.target.value };
                  setCoreCompetencies(next);
                }}
                placeholder="역량 설명"
                className="rounded-xl border border-[#E2D6C5] bg-white px-3 py-1.5 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none sm:col-span-7"
              />
              <button
                type="button"
                disabled={coreCompetencies.length <= 1}
                onClick={() => setCoreCompetencies(coreCompetencies.filter((_, i) => i !== idx))}
                className="inline-flex items-center justify-center rounded-xl border border-[#F3C8BC] bg-white p-1.5 text-[#B84734] hover:bg-[#FCEEE9] disabled:opacity-30 sm:col-span-1"
                aria-label="삭제"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 기술 스택 분야별 그룹 */}
      <section className="space-y-3 rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#2B2520]">기술 스택 (분야별 그룹)</h2>
            <p className="text-xs text-[#6E6257]">항목은 쉼표(,)로 구분해 입력합니다.</p>
          </div>
          <button
            type="button"
            onClick={() => setSkills([...skills, { category: '', itemsText: '' }])}
            className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A4038] transition-colors hover:border-[#2B2520] hover:text-[#2B2520]"
          >
            <Plus className="h-3.5 w-3.5" />
            분야 추가
          </button>
        </div>

        <div className="space-y-2.5">
          {skills.map((group, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 gap-2 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F3] p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                required
                value={group.category}
                onChange={(e) => {
                  const next = [...skills];
                  next[idx] = { ...next[idx], category: e.target.value };
                  setSkills(next);
                }}
                placeholder="분야 (예: Backend)"
                className="rounded-xl border border-[#E2D6C5] bg-white px-3 py-1.5 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none sm:col-span-3"
              />
              <input
                type="text"
                required
                value={group.itemsText}
                onChange={(e) => {
                  const next = [...skills];
                  next[idx] = { ...next[idx], itemsText: e.target.value };
                  setSkills(next);
                }}
                placeholder="Java 21, Spring Boot 3, JPA"
                className="rounded-xl border border-[#E2D6C5] bg-white px-3 py-1.5 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none sm:col-span-8"
              />
              <button
                type="button"
                onClick={() => setSkills(skills.filter((_, i) => i !== idx))}
                className="inline-flex items-center justify-center rounded-xl border border-[#F3C8BC] bg-white p-1.5 text-[#B84734] hover:bg-[#FCEEE9] sm:col-span-1"
                aria-label="분야 삭제"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 자기소개 & 경력 Markdown */}
      <section className="space-y-5 rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]">
        <div>
          <label className="mb-1.5 block font-display text-sm font-extrabold text-[#2B2520]">
            자기소개 (Markdown) *
          </label>
          <MarkdownEditor value={intro} onChange={setIntro} minHeightClass="min-h-[200px]" enableImageInsert={false} />
        </div>
        <div>
          <label className="mb-1.5 block font-display text-sm font-extrabold text-[#2B2520]">
            경력 (Markdown) *
          </label>
          <MarkdownEditor value={career} onChange={setCareer} minHeightClass="min-h-[200px]" enableImageInsert={false} />
        </div>
      </section>
    </form>
  );
}
