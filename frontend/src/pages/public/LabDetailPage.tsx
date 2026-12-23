import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, ArrowRight, List, MessageCircleQuestion, Sparkles } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { PostDetail } from '../../types/api';
import { BUDDIES, openBuddyChat } from '../../content/buddies';
import { getAiEnabledStatus } from '../../services/buddyRouter';
import { PageMeta } from '../../components/common/PageMeta';
import { ErrorView, LoadingView, NotFoundPage } from '../../components/common/StateViews';
import { MarkdownViewer } from '../../components/markdown/MarkdownViewer';
import { formatDate } from '../../utils/format';

export function LabDetailPage() {
  const { slug = '' } = useParams();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiEnabled, setAiEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getAiEnabledStatus().then((enabled) => {
      if (!cancelled) setAiEnabled(enabled);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setError(null);
    publicApi
      .getPostBySlug(slug)
      .then((data) => {
        if (!cancelled) setPost(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setNotFound(true);
        } else {
          setError(extractApiError(err).message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-[#FAF7F2] pt-24">
        <LoadingView />
      </div>
    );
  }
  if (notFound) {
    return (
      <div className="min-h-[60vh] bg-[#FAF7F2] pt-24">
        <NotFoundPage />
      </div>
    );
  }
  if (error || !post) {
    return (
      <div className="min-h-[60vh] bg-[#FAF7F2] px-5 pt-24">
        <ErrorView message={error || '게시글을 불러올 수 없습니다.'} />
      </div>
    );
  }

  const pubDate = formatDate(post.publishedAt);
  const updDate = formatDate(post.updatedAt);
  const askAboutPost = (initialPrompt?: string) =>
    openBuddyChat({
      buddyId: 'buggy',
      initialPrompt,
      context: { type: 'POST', slug: post.slug, title: post.title },
    });

  const postQuickPrompts = aiEnabled
    ? [
        '이 글 핵심만 3줄로 요약해 줘',
        '여기서 왜 이 해결 방식을 골랐나요?',
        '재발을 막기 위해 어떤 안전장치를 뒀어?',
      ]
    : ['이 글 핵심만 요약해 줘'];

  return (
    <article className="w-full bg-[#FAF7F2] text-[#2B2520]">
      <PageMeta
        title={post.title}
        description={post.summary || post.title}
        ogImage={post.thumbnailUrl}
      />

      {/* Warm Clean Reading Header */}
      <header className="border-b border-[#E8DFD3] bg-gradient-to-b from-[#EBF3ED]/70 to-[#FAF8F3] px-4 py-9 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-4xl space-y-3.5 sm:space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Link
              to={`/lab?category=${encodeURIComponent(post.category.slug)}`}
              className="inline-block rounded-full border border-[#CBE0D1] bg-white px-3.5 py-1 font-mono text-xs font-semibold text-[#436B4E] transition-colors hover:bg-[#5B8A68] hover:text-white"
            >
              {post.category.name}
            </Link>
            <div className="flex flex-wrap items-center gap-x-3 font-mono text-[11px] text-[#8C7E71] sm:text-xs">
              <span>발행 {pubDate}</span>
              {updDate && updDate !== pubDate && <span>수정 {updDate}</span>}
            </div>
            <button
              type="button"
              onClick={() => askAboutPost()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#CEE0D0] bg-white px-3.5 py-1 text-xs font-semibold text-[#4F7253] shadow-2xs transition-colors hover:border-[#4F7253] hover:bg-[#4F7253] hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>이 글에 대해 AI에게 물어보기</span>
            </button>
          </div>

          <h1 className="font-display text-2xl font-extrabold leading-snug tracking-tight text-[#2B2520] sm:text-4xl sm:leading-tight">
            {post.title}
          </h1>
          {post.summary && (
            <p className="text-[13px] leading-relaxed text-[#62574D] sm:text-base">{post.summary}</p>
          )}
        </div>
      </header>

      {/* Body Container */}
      <div className="mx-auto max-w-4xl space-y-7 px-4 py-7 sm:space-y-8 sm:px-8 sm:py-12">
        {post.thumbnailUrl && (
          <div className="overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#F4EFE6] sm:rounded-3xl">
            <img src={post.thumbnailUrl} alt={post.title} className="max-h-[28rem] w-full object-cover" />
          </div>
        )}

        <div className="rounded-2xl border border-[#E8DFD3] bg-white p-5 shadow-2xs sm:rounded-3xl sm:p-10">
          <MarkdownViewer content={post.content} className="prose-sm sm:prose-base" />
        </div>

        {/* #6 이 글에 대해 AI에게 바로 물어보기 */}
        <section
          aria-label="이 글에 대해 AI에게 물어보기"
          className="rounded-3xl border border-[#CEE0D0] bg-gradient-to-br from-[#EEF4EF]/85 to-white p-5 shadow-2xs sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <img
                src={BUDDIES.buggy.sprites.avatar}
                alt="buggy"
                className="h-11 w-11 shrink-0 rounded-full border border-[#CEE0D0] bg-white p-0.5"
                draggable={false}
              />
              <div>
                <p className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold text-[#2B2520] sm:text-base">
                  <MessageCircleQuestion className="h-4 w-4 text-[#4F7253]" />
                  이 글의 내용에 대해 buggy에게 물어보세요
                </p>
                <p className="mt-0.5 text-xs text-[#62574D]">
                  지금 읽으신 글의 소제목과 해결 과정을 근거로 바로 답변해 드려요.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => askAboutPost()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#4F7253] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3E5D42]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>직접 질문하기</span>
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {postQuickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => askAboutPost(prompt)}
                className="rounded-full border border-[#CEE0D0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#3A322C] transition-colors hover:border-[#4F7253] hover:bg-[#EEF4EF] hover:text-[#4F7253]"
              >
                “{prompt}”
              </button>
            ))}
          </div>
        </section>

        {/* 이전 / 다음 글 내비게이션 (FR-012) */}
        <nav className="grid grid-cols-1 gap-3.5 sm:grid-cols-2" aria-label="이전·다음 게시글">
          <div>
            {post.previousPost && (
              <Link
                to={`/lab/${post.previousPost.slug}`}
                className="cozy-card group flex h-full flex-col rounded-3xl p-5"
              >
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#8C7E71]">
                  <ArrowLeft className="h-3.5 w-3.5 text-[#5B8A68]" /> 이전 글
                </span>
                <span className="mt-1.5 line-clamp-1 text-sm font-bold text-[#2B2520] group-hover:text-[#436B4E]">
                  {post.previousPost.title}
                </span>
              </Link>
            )}
          </div>
          <div>
            {post.nextPost && (
              <Link
                to={`/lab/${post.nextPost.slug}`}
                className="cozy-card group flex h-full flex-col items-end rounded-3xl p-5 text-right"
              >
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#8C7E71]">
                  다음 글 <ArrowRight className="h-3.5 w-3.5 text-[#5B8A68]" />
                </span>
                <span className="mt-1.5 line-clamp-1 text-sm font-bold text-[#2B2520] group-hover:text-[#436B4E]">
                  {post.nextPost.title}
                </span>
              </Link>
            )}
          </div>
        </nav>

        <div className="text-center">
          <Link
            to="/lab"
            className="inline-flex items-center gap-2 rounded-full border border-[#E5DACB] bg-white px-6 py-2.5 text-sm font-semibold text-[#2B2520] transition-colors hover:border-[#5B8A68] hover:bg-[#5B8A68] hover:text-white"
          >
            <List className="h-4 w-4" />
            IT Lab 목록으로
          </Link>
        </div>
      </div>
    </article>
  );
}
