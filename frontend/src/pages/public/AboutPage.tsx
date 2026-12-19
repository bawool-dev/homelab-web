import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink, Mail } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { ProfileData } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { ErrorView, LoadingView } from '../../components/common/StateViews';
import { MarkdownViewer } from '../../components/markdown/MarkdownViewer';
import { FaqSection } from '../../components/home/AboutMeSections';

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

  return (
    <div className="w-full bg-white text-[#1A1A1C]">
      <PageMeta title="About" description={profile?.headline || '프로필 및 경력 소개'} />

      {/* Dark Atmospheric Subpage Header */}
      <section
        className="relative overflow-hidden bg-[#0A0B0D] px-5 pb-16 pt-32 text-white sm:px-8 sm:pb-20 sm:pt-36"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 70% 80% at 85% 105%, rgba(0, 229, 212, 0.36) 0%, rgba(14, 147, 144, 0.24) 42%, rgba(10, 11, 13, 0) 75%)',
        }}
      >
        <div className="mx-auto max-w-5xl">
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#00E5D4] uppercase">
            About Me
          </p>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl"
          >
            {profile?.name || 'BW'}
            <span className="text-[#00E5D4]">.</span>
          </motion.h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            {profile?.headline || '인프라 운영과 백엔드 개발을 함께 다루는 IT 엔지니어'}
          </p>

          {profile && (profile.email || profile.githubUrl) && (
            <div className="mt-7 flex flex-wrap gap-3">
              {profile.email && (
                <a
                  href={`mailto:${profile.email}`}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-[#00E5D4] hover:bg-[#0E9390]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {profile.email}
                </a>
              )}
              {profile.githubUrl && (
                <a
                  href={profile.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#1A1A1C] transition-colors hover:bg-[#F6F6F6]"
                >
                  GitHub
                  <ExternalLink className="h-3.5 w-3.5 text-[#0E9390]" />
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-5xl space-y-8 px-5 py-14 sm:px-8 sm:py-20">
        {loading ? (
          <LoadingView />
        ) : error || !profile ? (
          <ErrorView message={error || '프로필 정보를 불러올 수 없습니다.'} onRetry={load} />
        ) : (
          <>
            {/* 자기소개 (FR-007) */}
            <section className="rounded-3xl border border-[#DCE4E4] bg-white p-6 sm:p-9">
              <p className="font-mono text-xs font-bold tracking-wider text-[#0E9390] uppercase">
                Introduction
              </p>
              <h2 className="mt-1.5 mb-6 font-display text-2xl font-bold text-[#141619]">자기소개</h2>
              <MarkdownViewer content={profile.intro} className="prose-sm sm:prose-base" />
            </section>

            {/* 경력 (FR-007) */}
            <section className="rounded-3xl border border-[#DCE4E4] bg-[#F4F8F8] p-6 sm:p-9">
              <p className="font-mono text-xs font-bold tracking-wider text-[#0E9390] uppercase">
                Experience
              </p>
              <h2 className="mt-1.5 mb-6 font-display text-2xl font-bold text-[#141619]">경력</h2>
              <MarkdownViewer content={profile.career} className="prose-sm sm:prose-base" />
            </section>

            {/* 기술 스택 (FR-008) */}
            {profile.skills.length > 0 && (
              <section className="rounded-3xl border border-[#DCE4E4] bg-white p-6 sm:p-9">
                <p className="font-mono text-xs font-bold tracking-wider text-[#0E9390] uppercase">
                  Capabilities
                </p>
                <h2 className="mt-1.5 mb-6 font-display text-2xl font-bold text-[#141619]">기술 스택</h2>
                <div className="divide-y divide-[#DCE4E4]">
                  {profile.skills.map((group) => (
                    <div
                      key={group.category}
                      className="flex flex-col gap-3 py-5 first:pt-1 last:pb-1 sm:flex-row sm:items-start"
                    >
                      <div className="w-36 shrink-0 pt-1 font-mono text-xs font-bold uppercase tracking-wider text-[#141619]">
                        {group.category}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {group.items.map((item) => (
                          <span
                            key={item}
                            className="rounded-full border border-[#0E9390]/30 bg-[#F4F8F8] px-3.5 py-1 font-mono text-xs font-medium text-[#013E3E]"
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

            {/* FAQ */}
            <div className="pt-8">
              <FaqSection dark={false} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
