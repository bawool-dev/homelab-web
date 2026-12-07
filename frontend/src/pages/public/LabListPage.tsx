import { type FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { CategoryData, PageResponse, PostSummary } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Pagination } from '../../components/common/Pagination';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { formatDate } from '../../utils/format';

export function LabListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category') || '';
  const query = searchParams.get('q') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [searchInput, setSearchInput] = useState(query);
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [result, setResult] = useState<PageResponse<PostSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(query);
  }, [query]);

  useEffect(() => {
    publicApi.getCategories().then(setCategories).catch(() => {});
  }, []);

  const loadPosts = () => {
    setLoading(true);
    setError(null);
    publicApi
      .getPosts({
        category: category || undefined,
        q: query || undefined,
        page,
        size: 10,
      })
      .then(setResult)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPosts();
  }, [category, query, page]);

  const updateParams = (next: { category?: string; q?: string; page?: number }) => {
    const params = new URLSearchParams();
    const nextCat = next.category !== undefined ? next.category : category;
    const nextQ = next.q !== undefined ? next.q : query;
    const nextPage = next.page ?? 1;

    if (nextCat) params.set('category', nextCat);
    if (nextQ.trim()) params.set('q', nextQ.trim());
    if (nextPage > 1) params.set('page', String(nextPage));
    setSearchParams(params);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateParams({ q: searchInput, page: 1 });
  };

  return (
    <div className="space-y-6">
      <PageMeta title="IT Lab" description="홈랩 구축기, 기술 문서, 트러블슈팅 기록" />

      <header className="space-y-1.5 border-b border-slate-200 pb-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">IT Lab</p>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">기술 문서 &amp; 홈랩 기록</h1>
        <p className="text-sm text-slate-600">서버 구축 과정, 개발 노트 및 장애 트러블슈팅을 정리합니다.</p>
      </header>

      {/* 카테고리 탭 + 키워드 검색 */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <button
            type="button"
            onClick={() => updateParams({ category: '', page: 1 })}
            className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              !category
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            전체
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParams({ category: cat.slug, page: 1 })}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                category === cat.slug
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="제목·요약 검색..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                updateParams({ q: '', page: 1 });
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label="검색어 지우기"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </form>
      </div>

      {loading ? (
        <LoadingView />
      ) : error || !result ? (
        <ErrorView message={error || '게시글 목록을 불러올 수 없습니다.'} onRetry={loadPosts} />
      ) : result.data.length === 0 ? (
        <EmptyView
          title={query ? '검색 결과 없음' : '발행된 게시글이 없습니다.'}
          description={query ? `'${query}'에 해당하는 글을 찾지 못했습니다.` : undefined}
        />
      ) : (
        <>
          <div className="space-y-3.5">
            {result.data.map((post) => (
              <Link
                key={post.id}
                to={`/lab/${post.slug}`}
                className="group flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      {post.category.name}
                    </span>
                    <time className="font-mono text-slate-500">{formatDate(post.publishedAt)}</time>
                  </div>
                  <h2 className="text-base font-bold text-slate-900 group-hover:text-slate-700 sm:text-lg">
                    {post.title}
                  </h2>
                  {post.summary && (
                    <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{post.summary}</p>
                  )}
                </div>

                {post.thumbnailUrl && (
                  <div className="h-36 w-full shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-100 sm:h-24 sm:w-36">
                    <img
                      src={post.thumbnailUrl}
                      alt={post.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                )}
              </Link>
            ))}
          </div>

          <Pagination meta={result.page} onChangePage={(nextPage) => updateParams({ page: nextPage })} />
        </>
      )}
    </div>
  );
}
