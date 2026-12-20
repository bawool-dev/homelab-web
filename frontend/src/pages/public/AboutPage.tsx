import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink, Mail, MessageCircle } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { ProfileData } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { ErrorView, LoadingView } from '../../components/common/StateViews';
import { MarkdownViewer } from '../../components/markdown/MarkdownViewer';
import { BUDDIES, openBuddyChat } from '../../content/buddies';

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
    <div className="w-full bg-[#FAF7F2] text-[#2B2520]">
      <PageMeta title="About" description={profile?.headline || '프로필 및 홈랩 소개'} />

      {/* Warm Cozy Subpage Header with Lumo */}
      <section className="border-b border-[#E8DFD3] bg-gradient-to-b from-[#FDF5DF]/70 to-[#FAF8F3] px-4 py-8 sm:px-8 sm:py-14">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-5 sm:flex-row sm:items-center sm:gap-6">
          <div className="space-y-2.5 sm:space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3DFAB] bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#B37B12] sm:text-xs">
              About · Guided by lumo
            </span>
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="font-display text-2xl font-extrabold tracking-tight text-[#2B2520] sm:text-5xl"
            >
              {profile?.name || 'BW'}
              <span className="text-[#D99B26]">.</span>lab
            </motion.h1>
            <p className="max-w-2xl text-[13px] leading-relaxed text-[#62574D] sm:text-base">
              {profile?.headline || '인프라 운영과 백엔드 개발을 함께 다루며 직접 홈랩을 운영하는 IT 엔지니어입니다.'}
            </p>

            <div className="flex flex-wrap gap-2 pt-1.5 sm:gap-2.5 sm:pt-2">
              {profile?.email && (
                <a
                  href={`mailto:${profile.email}`}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5DACB] bg-white px-4 py-2 text-xs font-semibold text-[#2B2520] transition-colors hover:border-[#D99B26] hover:text-[#B37B12]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#D99B26]" />
                  {profile.email}
                </a>
              )}
              {profile?.githubUrl && (
                <a
                  href={profile.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-[#2B2520] px-4 py-2 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#436B4E]"
                >
                  GitHub
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => openBuddyChat({ buddyId: 'lumo' })}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F3DFAB] bg-[#FDF5DF] px-4 py-2 text-xs font-semibold text-[#B37B12] transition-colors hover:bg-[#D99B26] hover:text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>lumo에게 묻기</span>
              </button>
            </div>
          </div>

          <img
            src={BUDDIES.lumo.sprites.alt}
            alt="따뜻한 머그컵을 든 lumo"
            className="h-20 w-20 shrink-0 animate-buddy-float self-end object-contain drop-shadow-[0_10px_18px_rgba(217,155,38,0.2)] sm:h-36 sm:w-36 sm:self-auto"
            draggable={false}
          />
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-8 sm:space-y-6 sm:px-8 sm:py-14">
        {loading ? (
          <LoadingView />
        ) : error || !profile ? (
          <ErrorView message={error || '프로필 정보를 불러올 수 없습니다.'} onRetry={load} />
        ) : (
          <>
            <section className="rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-2xs sm:p-9">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#D99B26]">
                Introduction
              </p>
              <h2 className="mb-5 mt-1 font-display text-2xl font-extrabold text-[#2B2520]">
                자기소개
              </h2>
              <MarkdownViewer content={profile.intro} className="prose-sm sm:prose-base" />
            </section>

            <section className="rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-2xs sm:p-9">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#5B8A68]">
                Experience
              </p>
              <h2 className="mb-5 mt-1 font-display text-2xl font-extrabold text-[#2B2520]">
                경력 &amp; 경험
              </h2>
              <MarkdownViewer content={profile.career} className="prose-sm sm:prose-base" />
            </section>

            {profile.skills.length > 0 && (
              <section className="rounded-3xl border border-[#E8DFD3] bg-white p-6 shadow-2xs sm:p-9">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#D45B46]">
                  Capabilities
                </p>
                <h2 className="mb-5 mt-1 font-display text-2xl font-extrabold text-[#2B2520]">
                  기술 스택
                </h2>
                <div className="divide-y divide-[#F1EAE0]">
                  {profile.skills.map((group) => (
                    <div
                      key={group.category}
                      className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-start"
                    >
                      <div className="w-36 shrink-0 pt-1 font-mono text-xs font-bold uppercase tracking-wider text-[#6E6257]">
                        {group.category}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {group.items.map((item) => (
                          <span
                            key={item}
                            className="rounded-full border border-[#E8DFD3] bg-[#FAF7F2] px-3.5 py-1 font-mono text-xs font-medium text-[#2B2520]"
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
          </>
        )}
      </div>
    </div>
  );
}
