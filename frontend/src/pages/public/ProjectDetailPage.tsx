import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { Calendar, ExternalLink, List, MessageCircleQuestion, Sparkles, UserCheck } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { ProjectDetail } from '../../types/api';
import { BUDDIES, openBuddyChat } from '../../content/buddies';
import { getAiEnabledStatus } from '../../services/buddyRouter';
import { PageMeta } from '../../components/common/PageMeta';
import { ErrorView, LoadingView, NotFoundPage } from '../../components/common/StateViews';
import { MarkdownViewer } from '../../components/markdown/MarkdownViewer';
import { formatPeriod } from '../../utils/format';

export function ProjectDetailPage() {
  const { slug = '' } = useParams();
  const [project, setProject] = useState<ProjectDetail | null>(null);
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
      .getProjectBySlug(slug)
      .then((data) => {
        if (!cancelled) setProject(data);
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
  if (error || !project) {
    return (
      <div className="min-h-[60vh] bg-[#FAF7F2] px-5 pt-24">
        <ErrorView message={error || '프로젝트를 불러올 수 없습니다.'} />
      </div>
    );
  }

  const period = formatPeriod(project.startDate, project.endDate);
  const askAboutProject = (initialPrompt?: string) =>
    openBuddyChat({
      buddyId: 'pip',
      initialPrompt,
      context: { type: 'PROJECT', slug: project.slug, title: project.title },
    });

  const projectQuickPrompts = aiEnabled
    ? [
        '이 프로젝트 핵심 아키텍처를 요약해 줘',
        '왜 이 기술 스택을 선택했나요?',
        '가장 까다로웠던 기술적 과제는 뭐야?',
      ]
    : ['이 프로젝트 핵심만 요약해 줘'];

  return (
    <article className="w-full bg-[#FAF7F2] text-[#2B2520]">
      <PageMeta
        title={project.title}
        description={project.summary}
        ogImage={project.thumbnailUrl}
      />

      {/* Warm Clean Project Header */}
      <header className="border-b border-[#E8DFD3] bg-gradient-to-b from-[#FCECE8]/75 to-[#FAF8F3] px-4 py-9 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <span className="rounded-full border border-[#F2C9C0] bg-white px-3.5 py-1 font-mono text-xs font-semibold text-[#B84734]">
              {project.type}
            </span>
            {period && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#8C7E71]">
                <Calendar className="h-3.5 w-3.5" />
                {period}
              </span>
            )}
            <button
              type="button"
              onClick={() => askAboutProject()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#F2C9C0] bg-white px-3.5 py-1 text-xs font-semibold text-[#B84734] shadow-2xs transition-colors hover:border-[#D45B46] hover:bg-[#D45B46] hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>이 프로젝트에 대해 AI에게 물어보기</span>
            </button>
          </div>

          <div className="space-y-2.5 sm:space-y-3">
            <h1 className="font-display text-2xl font-extrabold leading-snug tracking-tight text-[#2B2520] sm:text-5xl sm:leading-tight">
              {project.title}
            </h1>
            <p className="text-[13px] leading-relaxed text-[#62574D] sm:text-base">{project.summary}</p>
          </div>

          {project.role && (
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5DACB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4A4038]">
              <UserCheck className="h-3.5 w-3.5 text-[#D45B46]" />
              <span>역할: {project.role}</span>
            </div>
          )}

          {project.techStack.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {project.techStack.map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-[#E5DACB] bg-white px-3 py-1 font-mono text-xs font-medium text-[#4A4038]"
                >
                  {tech}
                </span>
              ))}
            </div>
          )}

          {(project.githubUrl || project.demoUrl) && (
            <div className="flex flex-wrap gap-3 pt-2">
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-[#2B2520] px-5 py-2.5 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#D45B46]"
                >
                  GitHub 저장소
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {project.demoUrl && (
                <a
                  href={project.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#F2C9C0] bg-white px-5 py-2.5 text-xs font-semibold text-[#B84734] transition-colors hover:bg-[#D45B46] hover:text-white"
                >
                  Live Demo
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Body Container */}
      <div className="mx-auto max-w-4xl space-y-7 px-4 py-7 sm:space-y-8 sm:px-8 sm:py-12">
        {project.thumbnailUrl && (
          <div className="overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#F4EFE6] sm:rounded-3xl">
            <img src={project.thumbnailUrl} alt={project.title} className="max-h-[28rem] w-full object-cover" />
          </div>
        )}

        <div className="rounded-2xl border border-[#E8DFD3] bg-white p-5 shadow-2xs sm:rounded-3xl sm:p-10">
          <MarkdownViewer content={project.content} className="prose-sm sm:prose-base" />
        </div>

        {/* #6 이 프로젝트에 대해 AI에게 바로 물어보기 */}
        <section
          aria-label="이 프로젝트에 대해 AI에게 물어보기"
          className="rounded-3xl border border-[#F3C8BC] bg-gradient-to-br from-[#FCEEE9]/85 to-white p-5 shadow-2xs sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <img
                src={BUDDIES.pip.sprites.avatar}
                alt="pip"
                className="h-11 w-11 shrink-0 rounded-full border border-[#F3C8BC] bg-white p-0.5"
                draggable={false}
              />
              <div>
                <p className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold text-[#2B2520] sm:text-base">
                  <MessageCircleQuestion className="h-4 w-4 text-[#B84734]" />
                  이 프로젝트에 대해 pip에게 물어보세요
                </p>
                <p className="mt-0.5 text-xs text-[#62574D]">
                  기술 스택 선택 이유, 아키텍처, 트러블슈팅을 본문 근거로 바로 정리해 드려요.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => askAboutProject()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#D45B46] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B84734]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>직접 질문하기</span>
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {projectQuickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => askAboutProject(prompt)}
                className="rounded-full border border-[#F3C8BC] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#3A322C] transition-colors hover:border-[#D45B46] hover:bg-[#FCEEE9] hover:text-[#B84734]"
              >
                “{prompt}”
              </button>
            ))}
          </div>
        </section>

        <div className="text-center">
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 rounded-full border border-[#E5DACB] bg-white px-6 py-2.5 text-sm font-semibold text-[#2B2520] transition-colors hover:border-[#D45B46] hover:bg-[#D45B46] hover:text-white"
          >
            <List className="h-4 w-4" />
            프로젝트 목록으로
          </Link>
        </div>
      </div>
    </article>
  );
}
