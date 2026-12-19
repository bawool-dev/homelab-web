import { type FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, Search, X } from 'lucide-react';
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
    <div className="w-full bg-white text-[#1A1A1C]">
      <PageMeta title="IT Lab" description="홈랩 구축기, 기술 문서, 트러블슈팅 기록" />

      {/* Dark Atmospheric Subpage Header */}
      <section
        className="relative overflow-hidden bg-[#0A0B0D] px-5 pb-16 pt-32 text-white sm:px-8 sm:pb-20 sm:pt-36"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 85% at 88% 105%, rgba(0, 229, 212, 0.36) 0%, rgba(14, 147, 144, 0.22) 42%, rgba(10, 11, 13, 0) 72%)',
        }}
      >
        <div className="mx-auto max-w-6xl">
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#00E5D4] uppercase">
            IT Lab
          </p>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl"
          >
            기술 문서 &amp; 홈랩 기록
          </motion.h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
            Proxmox, Linux, Docker, 네트워크, 보안 구축 과정과 실전 트러블슈팅을 정리합니다.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-8 px-5 py-12 sm:px-8 sm:py-16">
        {/* 카테고리 필 탭 + 키워드 검색 */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => updateParams({ category: '', page: 1 })}
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                !category
                  ? 'border-[#013E3E] bg-[#013E3E] text-white'
                  : 'border-[#DCE4E4] bg-[#F4F8F8] text-[#5A6468] hover:border-[#0E9390]/45 hover:text-[#141619]'
              }`}
            >
              전체
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParams({ category: cat.slug, page: 1 })}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                  category === cat.slug
                    ? 'border-[#0E9390] bg-[#0E9390] text-white'
                    : 'border-[#DCE4E4] bg-[#F4F8F8] text-[#5A6468] hover:border-[#0E9390]/45 hover:text-[#141619]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64676E]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="제목 · 요약 검색..."
              className="w-full rounded-full border border-[#DCE4E4] bg-[#F4F8F8] py-2.5 pl-10 pr-9 text-sm text-[#141619] placeholder:text-[#5A6468] transition-colors focus:border-[#0E9390] focus:bg-white focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  updateParams({ q: '', page: 1 });
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64676E] hover:text-[#1A1A1C]"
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
            <div className="space-y-4">
              {result.data.map((post, idx) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.04 }}
                >
                  <Link
                    to={`/lab/${post.slug}`}
                    className="group flex flex-col justify-between gap-5 rounded-3xl border border-[#DCE4E4] bg-white p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0E9390] sm:flex-row sm:items-center sm:p-7"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="rounded-full border border-[#0E9390]/40 bg-[#F4F8F8] px-3 py-0.5 font-mono font-semibold text-[#0E9390]">
                          {post.category.name}
                        </span>
                        <time className="font-mono text-[#5A6468]">{formatDate(post.publishedAt)}</time>
                      </div>

                      <h2 className="font-display text-lg font-bold text-[#141619] transition-colors group-hover:text-[#0E9390] sm:text-xl">
                        {post.title}
                      </h2>

                      {post.summary && (
                        <p className="line-clamp-2 text-sm leading-relaxed text-[#5A6468]">
                          {post.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      {post.thumbnailUrl && (
                        <div className="h-36 w-full shrink-0 overflow-hidden rounded-2xl border border-[#DCE4E4] bg-[#F4F8F8] sm:h-24 sm:w-36">
                          <img
                            src={post.thumbnailUrl}
                            alt={post.title}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        </div>
                      )}
                      <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE4E4] text-[#141619] transition-all group-hover:border-[#0E9390] group-hover:bg-[#0E9390] group-hover:text-white sm:inline-flex">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>

            <Pagination meta={result.page} onChangePage={(nextPage) => updateParams({ page: nextPage })} />
          </>
        )}
      </div>
    </div>
  );
}
