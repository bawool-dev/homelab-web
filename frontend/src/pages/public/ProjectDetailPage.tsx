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

  if (loading) return <LoadingView />;
  if (notFound) return <NotFoundPage />;
  if (error || !project) return <ErrorView message={error || '프로젝트를 불러올 수 없습니다.'} />;

  const period = formatPeriod(project.startDate, project.endDate);

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <PageMeta
        title={project.title}
        description={project.summary}
        ogImage={project.thumbnailUrl}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <header className="space-y-4 border-b border-slate-200 pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-800">
              {project.type}
            </span>
            {period && (
              <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
                <Calendar className="h-3.5 w-3.5" />
                {period}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{project.title}</h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">{project.summary}</p>
          </div>

          {project.role && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <UserCheck className="h-4 w-4 text-slate-500" />
              <span>역할: {project.role}</span>
            </div>
          )}

          {project.techStack.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {project.techStack.map((tech) => (
                <span
                  key={tech}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                >
                  {tech}
                </span>
              ))}
            </div>
          )}

          {(project.githubUrl || project.demoUrl) && (
            <div className="flex flex-wrap gap-2.5 pt-1">
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  Live Demo
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </header>

        {project.thumbnailUrl && (
          <div className="my-6 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <img src={project.thumbnailUrl} alt={project.title} className="max-h-96 w-full object-cover" />
          </div>
        )}

        <div className="mt-6">
          <MarkdownViewer content={project.content} />
        </div>
      </div>

      <div className="text-center">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          <List className="h-4 w-4" />
          목록으로
        </Link>
      </div>
    </article>
  );
}
