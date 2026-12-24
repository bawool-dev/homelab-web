import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, MessageCircle, Search, X } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { CategoryData, PageResponse, PostSummary } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Pagination } from '../../components/common/Pagination';
import { EmptyView, ErrorView, LoadingView } from '../../components/common/StateViews';
import { BUDDIES, openBuddyChat } from '../../content/buddies';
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
  const reqSeqRef = useRef(0);

  useEffect(() => {
    setSearchInput(query);
  }, [query]);

  useEffect(() => {
    publicApi.getCategories().then(setCategories).catch(() => {});
  }, []);

  const loadPosts = () => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setError(null);
    publicApi
      .getPosts({
        category: category || undefined,
        q: query || undefined,
        page,
        size: 10,
      })
      .then((res) => {
        if (seq !== reqSeqRef.current) return;
        setResult(res);
      })
      .catch((err) => {
        if (seq !== reqSeqRef.current) return;
        setError(extractApiError(err).message);
      })
      .finally(() => {
        if (seq === reqSeqRef.current) {
          setLoading(false);
        }
      });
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
    <div className="w-full bg-[#FAF7F2] text-[#2B2520]">
      <PageMeta title="IT Lab" description="홈랩 구축기, 기술 문서, 트러블슈팅 기록" />

      {/* Warm Sage Subpage Header with Buggy */}
      <section className="border-b border-[#E8DFD3] bg-gradient-to-b from-[#EBF3ED]/85 to-[#FAF8F3] px-4 py-8 sm:px-8 sm:py-14">
        <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-5 sm:flex-row sm:items-center sm:gap-6">
          <div className="space-y-2.5 sm:space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBE0D1] bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#436B4E] sm:text-xs">
              IT Lab · Guided by buggy
            </span>
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="font-display text-2xl font-extrabold tracking-tight text-[#2B2520] sm:text-5xl"
            >
              기술 문서 &amp; 홈랩 기록
            </motion.h1>
            <p className="max-w-2xl text-[13px] leading-relaxed text-[#62574D] sm:text-base">
              Proxmox, Linux, Docker, 백엔드, 보안 구축 과정과 원인부터 파고든 실전 트러블슈팅을 기록합니다.
            </p>
          </div>

          <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={() => openBuddyChat({ buddyId: 'buggy' })}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#CBE0D1] bg-white px-3.5 py-2 text-xs font-semibold text-[#436B4E] shadow-2xs transition-colors hover:bg-[#5B8A68] hover:text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>buggy에게 문서 찾기</span>
            </button>
            <img
              src={BUDDIES.buggy.sprites.alt}
              alt="책을 읽는 buggy"
              className="h-18 w-18 shrink-0 animate-buddy-breathe object-contain sm:h-28 sm:w-28"
              draggable={false}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-8 sm:space-y-7 sm:px-8 sm:py-12">
        {/* 카테고리 필 탭 + 키워드 검색 */}
        <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => updateParams({ category: '', page: 1 })}
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                !category
                  ? 'border-[#2B2520] bg-[#2B2520] text-[#FAF7F2]'
                  : 'border-[#E5DACB] bg-white text-[#62574D] hover:border-[#5B8A68] hover:text-[#436B4E]'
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
                    ? 'border-[#5B8A68] bg-[#5B8A68] text-white'
                    : 'border-[#E5DACB] bg-white text-[#62574D] hover:border-[#5B8A68] hover:text-[#436B4E]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7E71]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="제목 · 요약 검색..."
              className="w-full rounded-full border border-[#E5DACB] bg-white py-2.5 pl-10 pr-9 text-sm text-[#2B2520] placeholder:text-[#9B8E80] transition-colors focus:border-[#5B8A68] focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  updateParams({ q: '', page: 1 });
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C7E71] hover:text-[#2B2520]"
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
              {result.data.map((post, idx) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.03 }}
                >
                  <Link
                    to={`/lab/${post.slug}`}
                    className="cozy-card group flex flex-col justify-between gap-5 rounded-3xl p-5 sm:flex-row sm:items-center sm:p-6"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="rounded-full bg-[#EBF3ED] px-3 py-0.5 font-mono font-semibold text-[#436B4E]">
                          {post.category.name}
                        </span>
                        <time className="font-mono text-[#8C7E71]">{formatDate(post.publishedAt)}</time>
                      </div>

                      <h2 className="font-display text-lg font-bold text-[#2B2520] transition-colors group-hover:text-[#436B4E] sm:text-xl">
                        {post.title}
                      </h2>

                      {post.summary && (
                        <p className="line-clamp-2 text-sm leading-relaxed text-[#62574D]">
                          {post.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      {post.thumbnailUrl && (
                        <div className="h-36 w-full shrink-0 overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#F4EFE6] sm:h-24 sm:w-36">
                          <img
                            src={post.thumbnailUrl}
                            alt={post.title}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        </div>
                      )}
                      <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5DACB] bg-[#FAF7F2] text-[#4A4038] transition-all group-hover:border-[#5B8A68] group-hover:bg-[#5B8A68] group-hover:text-white sm:inline-flex">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>

            <Pagination
              meta={result.page}
              onChangePage={(nextPage) => {
                updateParams({ page: nextPage });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
