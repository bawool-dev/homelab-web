import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { PublicLayout } from './components/layout/PublicLayout';
import { LoadingView, NotFoundPage } from './components/common/StateViews';
import { HomePage } from './pages/public/HomePage';

// 공개 서브 화면 (마크다운·코드 하이라이트 포함 상세 화면은 진입 시점에만 로드)
const AboutPage = lazy(() => import('./pages/public/AboutPage').then((m) => ({ default: m.AboutPage })));
const LabListPage = lazy(() => import('./pages/public/LabListPage').then((m) => ({ default: m.LabListPage })));
const LabDetailPage = lazy(() => import('./pages/public/LabDetailPage').then((m) => ({ default: m.LabDetailPage })));
const ProjectListPage = lazy(() => import('./pages/public/ProjectListPage').then((m) => ({ default: m.ProjectListPage })));
const ProjectDetailPage = lazy(() => import('./pages/public/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })));

// 관리자 영역 전체 (공개 방문자 초기 번들에서 완전 분리)
const AdminLayout = lazy(() => import('./components/layout/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const AdminPostListPage = lazy(() => import('./pages/admin/AdminPostListPage').then((m) => ({ default: m.AdminPostListPage })));
const AdminPostFormPage = lazy(() => import('./pages/admin/AdminPostFormPage').then((m) => ({ default: m.AdminPostFormPage })));
const AdminProjectListPage = lazy(() => import('./pages/admin/AdminProjectListPage').then((m) => ({ default: m.AdminProjectListPage })));
const AdminProjectFormPage = lazy(() => import('./pages/admin/AdminProjectFormPage').then((m) => ({ default: m.AdminProjectFormPage })));
const AdminProfilePage = lazy(() => import('./pages/admin/AdminProfilePage').then((m) => ({ default: m.AdminProfilePage })));
const AdminMediaPage = lazy(() => import('./pages/admin/AdminMediaPage').then((m) => ({ default: m.AdminMediaPage })));
const AdminDiaryPage = lazy(() => import('./pages/admin/AdminDiaryPage').then((m) => ({ default: m.AdminDiaryPage })));
const AdminSchedulePage = lazy(() => import('./pages/admin/AdminSchedulePage').then((m) => ({ default: m.AdminSchedulePage })));
const AdminTodoPage = lazy(() => import('./pages/admin/AdminTodoPage').then((m) => ({ default: m.AdminTodoPage })));
const AdminAssistantPage = lazy(() => import('./pages/admin/AdminAssistantPage').then((m) => ({ default: m.AdminAssistantPage })));

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[#FAF8F3]">
      <LoadingView label="화면 불러오는 중..." />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* 공개 6화면 + 404 */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/lab" element={<LabListPage />} />
            <Route path="/lab/:slug" element={<LabDetailPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
            <Route path="/projects/:slug" element={<ProjectDetailPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* 관리자 로그인 */}
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* 관리자 보호 영역 (AdminLayout 내부 인증 가드) */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="posts" element={<AdminPostListPage />} />
            <Route path="posts/new" element={<AdminPostFormPage />} />
            <Route path="posts/:id/edit" element={<AdminPostFormPage />} />
            <Route path="projects" element={<AdminProjectListPage />} />
            <Route path="projects/new" element={<AdminProjectFormPage />} />
            <Route path="projects/:id/edit" element={<AdminProjectFormPage />} />
            <Route path="profile" element={<AdminProfilePage />} />
            <Route path="media" element={<AdminMediaPage />} />
            <Route path="diary" element={<AdminDiaryPage />} />
            <Route path="schedule" element={<AdminSchedulePage />} />
            <Route path="todos" element={<AdminTodoPage />} />
            <Route path="assistant" element={<AdminAssistantPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
