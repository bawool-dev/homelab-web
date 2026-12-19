import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, ArrowRight, List } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { PostDetail } from '../../types/api';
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

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setError(null);
    publicApi
      .getPostBySlug(slug)
      .then(setPost)
      .catch((err) => {
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setNotFound(true);
        } else {
          setError(extractApiError(err).message);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-white pt-32">
        <LoadingView />
      </div>
    );
  }
  if (notFound) {
    return (
      <div className="min-h-[60vh] bg-white pt-32">
        <NotFoundPage />
      </div>
    );
  }
  if (error || !post) {
    return (
      <div className="min-h-[60vh] bg-white px-5 pt-32">
        <ErrorView message={error || '게시글을 불러올 수 없습니다.'} />
      </div>
    );
  }

  const pubDate = formatDate(post.publishedAt);
  const updDate = formatDate(post.updatedAt);

  return (
    <article className="w-full bg-white text-[#1A1A1C]">
      <PageMeta
        title={post.title}
        description={post.summary || post.title}
        ogImage={post.thumbnailUrl}
      />

      {/* Dark Editorial Post Header */}
      <header
        className="relative overflow-hidden bg-[#0A0B0D] px-5 pb-14 pt-32 text-white sm:px-8 sm:pb-16 sm:pt-36"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 80% at 85% 110%, rgba(0, 229, 212, 0.36) 0%, rgba(14, 147, 144, 0.22) 45%, rgba(10, 11, 13, 0) 74%)',
        }}
      >
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={`/lab?category=${encodeURIComponent(post.category.slug)}`}
              className="inline-block rounded-full border border-[#00E5D4]/45 bg-[#013E3E]/70 px-3.5 py-1 font-mono text-xs font-semibold text-[#8FE3DB] transition-colors hover:bg-[#0E9390] hover:text-white"
            >
              {post.category.name}
            </Link>
            <div className="flex flex-wrap items-center gap-x-4 font-mono text-xs text-white/55">
              <span>발행 {pubDate}</span>
              {updDate && updDate !== pubDate && <span>수정 {updDate}</span>}
            </div>
          </div>

          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            {post.title}
          </h1>
          {post.summary && (
            <p className="text-sm leading-relaxed text-white/70 sm:text-base">{post.summary}</p>
          )}
        </div>
      </header>

      {/* Body Container */}
      <div className="mx-auto max-w-3xl space-y-10 px-5 py-12 sm:px-8 sm:py-16">
        {post.thumbnailUrl && (
          <div className="overflow-hidden rounded-3xl border border-[#E4E7EB] bg-[#F6F6F6]">
            <img src={post.thumbnailUrl} alt={post.title} className="max-h-[28rem] w-full object-cover" />
          </div>
        )}

        <div className="rounded-3xl border border-[#E4E7EB] bg-white p-6 sm:p-10">
          <MarkdownViewer content={post.content} />
        </div>

        {/* 이전 / 다음 글 내비게이션 (FR-012) */}
        <nav className="grid grid-cols-1 gap-3.5 sm:grid-cols-2" aria-label="이전·다음 게시글">
          <div>
            {post.previousPost && (
              <Link
                to={`/lab/${post.previousPost.slug}`}
                className="group flex h-full flex-col rounded-3xl border border-[#DCE4E4] bg-[#F4F8F8] p-5 transition-all hover:border-[#0E9390] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#5A6468]">
                  <ArrowLeft className="h-3.5 w-3.5 text-[#0E9390]" /> 이전 글
                </span>
                <span className="mt-1.5 line-clamp-1 text-sm font-bold text-[#141619] group-hover:text-[#0E9390]">
                  {post.previousPost.title}
                </span>
              </Link>
            )}
          </div>
          <div>
            {post.nextPost && (
              <Link
                to={`/lab/${post.nextPost.slug}`}
                className="group flex h-full flex-col items-end rounded-3xl border border-[#DCE4E4] bg-[#F4F8F8] p-5 text-right transition-all hover:border-[#0E9390] hover:bg-white"
              >
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#5A6468]">
                  다음 글 <ArrowRight className="h-3.5 w-3.5 text-[#0E9390]" />
                </span>
                <span className="mt-1.5 line-clamp-1 text-sm font-bold text-[#141619] group-hover:text-[#0E9390]">
                  {post.nextPost.title}
                </span>
              </Link>
            )}
          </div>
        </nav>

        <div className="text-center">
          <Link
            to="/lab"
            className="inline-flex items-center gap-2 rounded-full border border-[#DCE4E4] bg-white px-6 py-2.5 text-sm font-semibold text-[#141619] transition-colors hover:border-[#0E9390] hover:bg-[#0E9390] hover:text-white"
          >
            <List className="h-4 w-4" />
            IT Lab 목록으로
          </Link>
        </div>
      </div>
    </article>
  );
}
