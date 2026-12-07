import { useEffect, useState } from 'react';
import { ExternalLink, Mail } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { ProfileData } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { ErrorView, LoadingView } from '../../components/common/StateViews';
import { MarkdownViewer } from '../../components/markdown/MarkdownViewer';

export function AboutPage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    setError(null);
    publicApi
      .getProfile()
      .then(setProfile)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingView />;
  if (error || !profile) return <ErrorView message={error || '프로필 정보를 불러올 수 없습니다.'} onRetry={load} />;

  const hasContact = Boolean(profile.email || profile.githubUrl);

  return (
    <div className="space-y-8">
      <PageMeta title="About" description={profile.headline} />

      <header className="space-y-2 border-b border-slate-200 pb-6">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">About</p>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{profile.name}</h1>
        <p className="text-sm text-slate-600 sm:text-base">{profile.headline}</p>
      </header>

      {/* 자기소개 (FR-007) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 text-base font-bold text-slate-900">자기소개</h2>
        <MarkdownViewer content={profile.intro} className="prose-sm sm:prose-base" />
      </section>

      {/* 경력 (FR-007) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 text-base font-bold text-slate-900">경력</h2>
        <MarkdownViewer content={profile.career} className="prose-sm sm:prose-base" />
      </section>

      {/* 기술 스택 (FR-008) */}
      {profile.skills.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-bold text-slate-900">기술 스택</h2>
          <div className="space-y-4">
            {profile.skills.map((group) => (
              <div key={group.category} className="flex flex-col gap-2 sm:flex-row sm:items-start">
                <div className="w-32 shrink-0 pt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {group.category}
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.items.map((item) => (
                    <span
                      key={item}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-800"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 연락처 (FR-009: 빈 항목 숨김) */}
      {hasContact && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-bold text-slate-900">연락처</h2>
          <div className="flex flex-wrap gap-3">
            {profile.email && (
              <a
                href={`mailto:${profile.email}`}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
              >
                <Mail className="h-4 w-4 text-slate-600" />
                {profile.email}
              </a>
            )}
            {profile.githubUrl && (
              <a
                href={profile.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
              >
                GitHub
                <ExternalLink className="h-4 w-4 text-slate-600" />
              </a>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
