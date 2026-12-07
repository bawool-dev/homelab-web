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

  if (loading) return <LoadingView />;
  if (notFound) return <NotFoundPage />;
  if (error || !post) return <ErrorView message={error || '게시글을 불러올 수 없습니다.'} />;

  const pubDate = formatDate(post.publishedAt);
  const updDate = formatDate(post.updatedAt);

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <PageMeta
        title={post.title}
        description={post.summary || post.title}
        ogImage={post.thumbnailUrl}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <Link
            to={`/lab?category=${encodeURIComponent(post.category.slug)}`}
            className="inline-block rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
          >
            {post.category.name}
          </Link>
          <h1 className="text-2xl font-bold leading-snug text-slate-900 sm:text-3xl">{post.title}</h1>
          {post.summary && <p className="text-sm text-slate-600 sm:text-base">{post.summary}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-slate-500">
            <span>발행일 {pubDate}</span>
            {updDate && updDate !== pubDate && <span>수정일 {updDate}</span>}
          </div>
        </header>

        {post.thumbnailUrl && (
          <div className="my-6 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <img src={post.thumbnailUrl} alt={post.title} className="max-h-96 w-full object-cover" />
          </div>
        )}

        <div className="mt-6">
          <MarkdownViewer content={post.content} />
        </div>
      </div>

      {/* 이전 / 다음 글 내비게이션 (FR-012) */}
      <nav className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="이전·다음 게시글">
        <div>
          {post.previousPost && (
            <Link
              to={`/lab/${post.previousPost.slug}`}
              className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300"
            >
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                <ArrowLeft className="h-3.5 w-3.5" /> 이전 글
              </span>
              <span className="mt-1 line-clamp-1 text-sm font-semibold text-slate-900">
                {post.previousPost.title}
              </span>
            </Link>
          )}
        </div>
        <div>
          {post.nextPost && (
            <Link
              to={`/lab/${post.nextPost.slug}`}
              className="flex h-full flex-col items-end rounded-xl border border-slate-200 bg-white p-4 text-right hover:border-slate-300"
            >
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                다음 글 <ArrowRight className="h-3.5 w-3.5" />
              </span>
              <span className="mt-1 line-clamp-1 text-sm font-semibold text-slate-900">
                {post.nextPost.title}
              </span>
            </Link>
          )}
        </div>
      </nav>

      <div className="text-center">
        <Link
          to="/lab"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          <List className="h-4 w-4" />
          목록으로
        </Link>
      </div>
    </article>
  );
}
