import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, FolderGit2, Home, Inbox, MessageCircle, RotateCcw } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { BUDDIES, openBuddyChat } from '../../content/buddies';
import type { PostSummary } from '../../types/api';
import { PageMeta } from './PageMeta';

export function LoadingView({ label = '불러오는 중...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-sm text-[#6E6257]">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E2D6C5] border-t-[#5B8A68]" />
      <p className="mt-3 font-medium">{label}</p>
    </div>
  );
}

export function EmptyView({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-[#D5C7B6] bg-white/90 px-6 py-14 text-center">
      <Inbox className="mx-auto h-8 w-8 text-[#9B8E80]" />
      <p className="mt-3 text-sm font-semibold text-[#2B2520]">{title}</p>
      {description && <p className="mt-1 text-xs text-[#6E6257]">{description}</p>}
    </div>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#F3C8BC] bg-gradient-to-b from-[#FFF9F6] to-[#FCEEE9]/75 px-6 py-10 text-center shadow-[0_14px_32px_-24px_rgba(184,71,52,0.28)]">
      <div className="relative mx-auto flex h-24 w-24 items-end justify-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-1 rounded-full bg-[#E06D53]/20 blur-xl"
        />
        <span
          aria-hidden="true"
          className="animate-shadow-hop pointer-events-none absolute bottom-1 left-1/2 h-2.5 w-14 -translate-x-1/2 rounded-full bg-[#2B2520]/20 blur-[2px]"
        />
        <img
          src={BUDDIES.pip.sprites.active}
          alt="빠르게 복구를 돕는 pip"
          className="animate-buddy-hop relative z-10 h-20 w-20 object-contain drop-shadow-[0_5px_9px_rgba(64,48,34,0.16)]"
          draggable={false}
        />
      </div>

      <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#F3C8BC] bg-white px-3 py-0.5 text-[11px] font-bold text-[#B84734]">
        “잠깐 통신이 삐끗했어요! pip이 바로 다시 시도해 볼게요!”
      </span>
      <p className="mt-2.5 font-display text-base font-extrabold text-[#2B2520]">
        데이터를 불러오는 중 문제가 생겼어요
      </p>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#7E453A]">{message}</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#E06D53] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B84734]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>다시 시도</span>
          </button>
        )}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-semibold text-[#4A4038] transition-colors hover:bg-[#FAF7F2]"
        >
          <Home className="h-3.5 w-3.5" />
          <span>Home으로 이동</span>
        </Link>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  const [recentPosts, setRecentPosts] = useState<PostSummary[]>([]);

  useEffect(() => {
    let active = true;
    publicApi
      .getPosts({ page: 1, size: 3 })
      .then((res) => {
        if (active) setRecentPosts(res.data);
      })
      .catch(() => {
        // 404 화면은 API 실패 시에도 깔끔하게 기본 안내 유지
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:py-20">
      <PageMeta title="페이지를 찾을 수 없습니다 (404)" />

      <div className="relative overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white px-6 py-10 text-center shadow-[0_18px_40px_-24px_rgba(64,48,34,0.18)] sm:px-10">
        {/* Subtle cozy corner ambient glows */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-12 -top-12 h-40 w-40 rounded-full bg-[#EEF4EF] blur-2xl"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 -right-12 h-40 w-40 rounded-full bg-[#FEF7E2] blur-2xl"
        />

        {/* Mini 3-Buddy Cozy Lost-Map Stage */}
        <div className="relative mx-auto flex h-32 w-full max-w-xs items-end justify-center gap-3 sm:h-36">
          {/* Lumo floating left lighting the way */}
          <div className="relative mb-5 flex flex-col items-center">
            <span
              aria-hidden="true"
              className="animate-lumo-aura pointer-events-none absolute inset-0 -m-2 rounded-full bg-[#F4C553]/30 blur-xl"
            />
            <img
              src={BUDDIES.lumo.sprites.active}
              alt="길을 비춰주는 lumo"
              className="animate-buddy-float relative h-16 w-16 object-contain drop-shadow-[0_6px_10px_rgba(244,197,83,0.32)] sm:h-20 sm:w-20"
              draggable={false}
            />
          </div>

          {/* Buggy center spotlight inspecting the missing route */}
          <div className="relative flex flex-col items-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -m-3 rounded-full bg-[#7A9E7E]/22 blur-xl"
            />
            <span
              aria-hidden="true"
              className="animate-shadow-waddle pointer-events-none absolute bottom-0 left-1/2 h-3 w-16 -translate-x-1/2 rounded-full bg-[#2B2520]/20 blur-[2px]"
            />
            <img
              src={BUDDIES.buggy.sprites.active}
              alt="길을 찾는 buggy"
              className="animate-buddy-waddle relative z-10 h-24 w-24 object-contain drop-shadow-[0_7px_11px_rgba(64,48,34,0.16)] sm:h-28 sm:w-28"
              draggable={false}
            />
          </div>

          {/* Pip right hopping with a flag pointing home */}
          <div className="relative mb-1 flex flex-col items-center">
            <span
              aria-hidden="true"
              className="animate-shadow-hop pointer-events-none absolute bottom-0 left-1/2 h-2.5 w-12 -translate-x-1/2 rounded-full bg-[#2B2520]/18 blur-[2px]"
            />
            <img
              src={BUDDIES.pip.sprites.main}
              alt="홈 방향을 안내하는 pip"
              className="animate-buddy-hop relative z-10 h-16 w-16 object-contain drop-shadow-[0_6px_10px_rgba(64,48,34,0.15)] sm:h-20 sm:w-20"
              draggable={false}
            />
          </div>
        </div>

        <p className="relative mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#CEE0D0] bg-[#EEF4EF] px-3.5 py-1 text-xs font-bold text-[#4F7253]">
          “어라? 돋보기로 다 찾아봤는데 이 주소는 연구실 지도에 없어요!”
        </p>

        <p className="relative mt-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8C7E71]">
          HTTP 404 · Not Found
        </p>

        <h1 className="relative mt-1.5 font-display text-2xl font-extrabold text-[#2B2520] sm:text-3xl">
          요청하신 페이지를 찾을 수 없어요
        </h1>
        <p className="relative mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#6E6257] sm:text-sm">
          주소가 바뀌었거나 삭제·비공개 처리된 페이지예요. 아래 메뉴나 최근 IT Lab 글에서 원하시는 내용을 바로 찾아보세요!
        </p>

        <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-5 py-2.5 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#4F7253] sm:text-sm"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Home으로 돌아가기</span>
          </Link>
          <Link
            to="/lab"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#CEE0D0] bg-[#EEF4EF]/70 px-4 py-2.5 text-xs font-semibold text-[#4F7253] transition-colors hover:bg-[#4F7253] hover:text-white sm:text-sm"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>IT Lab</span>
          </Link>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F3C8BC] bg-[#FCEEE9]/70 px-4 py-2.5 text-xs font-semibold text-[#B84734] transition-colors hover:bg-[#D45B46] hover:text-white sm:text-sm"
          >
            <FolderGit2 className="h-3.5 w-3.5" />
            <span>Projects</span>
          </Link>
          <button
            type="button"
            onClick={() => openBuddyChat({ buddyId: 'buggy' })}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F3DFAB] bg-[#FEF7E2] px-4 py-2.5 text-xs font-semibold text-[#9E6B0E] transition-colors hover:bg-[#F4C553] hover:text-[#2B2520] sm:text-sm"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>버디에게 길 묻기</span>
          </button>
        </div>

        {recentPosts.length > 0 && (
          <div className="mt-8 border-t border-[#F1EAE0] pt-6 text-left">
            <p className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8C7E71]">
              대신 이런 글은 어때요?
            </p>
            <div className="space-y-2">
              {recentPosts.map((post) => (
                <Link
                  key={post.id}
                  to={`/lab/${post.slug}`}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-[#E8DFD3] bg-[#FAF8F3]/80 px-4 py-3 transition-colors hover:border-[#7A9E7E] hover:bg-[#EEF4EF]/50"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-semibold text-[#4F7253]">
                      {post.category.name}
                    </span>
                    <p className="truncate text-xs font-bold text-[#2B2520] group-hover:text-[#4F7253] sm:text-sm">
                      {post.title}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#8C7E71] transition-transform group-hover:translate-x-0.5 group-hover:text-[#4F7253]" />
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
