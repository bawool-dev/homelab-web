import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { Calendar, ExternalLink, List, UserCheck } from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { ProjectDetail } from '../../types/api';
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

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setError(null);
    publicApi
      .getProjectBySlug(slug)
      .then(setProject)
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
  if (error || !project) {
    return (
      <div className="min-h-[60vh] bg-white px-5 pt-32">
        <ErrorView message={error || '프로젝트를 불러올 수 없습니다.'} />
      </div>
    );
  }

  const period = formatPeriod(project.startDate, project.endDate);

  return (
    <article className="w-full bg-white text-[#1A1A1C]">
      <PageMeta
        title={project.title}
        description={project.summary}
        ogImage={project.thumbnailUrl}
      />

      {/* Dark Atmospheric Project Header */}
      <header
        className="relative overflow-hidden bg-[#0A0B0D] px-5 pb-14 pt-32 text-white sm:px-8 sm:pb-16 sm:pt-36"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 80% at 85% 110%, rgba(0, 229, 212, 0.36) 0%, rgba(14, 147, 144, 0.24) 45%, rgba(10, 11, 13, 0) 75%)',
        }}
      >
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-[#00E5D4]/45 bg-[#013E3E]/70 px-3.5 py-1 font-mono text-xs font-semibold text-[#8FE3DB]">
              {project.type}
            </span>
            {period && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white/60">
                <Calendar className="h-3.5 w-3.5" />
                {period}
              </span>
            )}
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              {project.title}
            </h1>
            <p className="text-sm leading-relaxed text-white/75 sm:text-base">{project.summary}</p>
          </div>

          {project.role && (
            <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white/85">
              <UserCheck className="h-3.5 w-3.5 text-[#00E5D4]" />
              <span>역할: {project.role}</span>
            </div>
          )}

          {project.techStack.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {project.techStack.map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-xs font-medium text-white/85"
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
                  className="inline-flex items-center gap-2 rounded-full bg-[#0E9390] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#00E5D4] hover:text-[#0A0B0D]"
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
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#141619] transition-colors hover:bg-[#F4F8F8]"
                >
                  Live Demo
                  <ExternalLink className="h-3.5 w-3.5 text-[#0E9390]" />
                </a>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Body Container */}
      <div className="mx-auto max-w-3xl space-y-10 px-5 py-12 sm:px-8 sm:py-16">
        {project.thumbnailUrl && (
          <div className="overflow-hidden rounded-3xl border border-[#E4E7EB] bg-[#F6F6F6]">
            <img src={project.thumbnailUrl} alt={project.title} className="max-h-[28rem] w-full object-cover" />
          </div>
        )}

        <div className="rounded-3xl border border-[#E4E7EB] bg-white p-6 sm:p-10">
          <MarkdownViewer content={project.content} />
        </div>

        <div className="text-center">
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 rounded-full border border-[#DCE4E4] bg-white px-6 py-2.5 text-sm font-semibold text-[#141619] transition-colors hover:border-[#0E9390] hover:bg-[#0E9390] hover:text-white"
          >
            <List className="h-4 w-4" />
            프로젝트 목록으로
          </Link>
        </div>
      </div>
    </article>
  );
}
