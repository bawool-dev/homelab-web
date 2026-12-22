import { Route, Routes } from 'react-router-dom';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { NotFoundPage } from './components/common/StateViews';
import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { LabListPage } from './pages/public/LabListPage';
import { LabDetailPage } from './pages/public/LabDetailPage';
import { ProjectListPage } from './pages/public/ProjectListPage';
import { ProjectDetailPage } from './pages/public/ProjectDetailPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminPostListPage } from './pages/admin/AdminPostListPage';
import { AdminPostFormPage } from './pages/admin/AdminPostFormPage';
import { AdminProjectListPage } from './pages/admin/AdminProjectListPage';
import { AdminProjectFormPage } from './pages/admin/AdminProjectFormPage';
import { AdminProfilePage } from './pages/admin/AdminProfilePage';
import { AdminMediaPage } from './pages/admin/AdminMediaPage';
import { AdminDiaryPage } from './pages/admin/AdminDiaryPage';
import { AdminSchedulePage } from './pages/admin/AdminSchedulePage';
import { AdminTodoPage } from './pages/admin/AdminTodoPage';

export function App() {
  return (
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
      </Route>
    </Routes>
  );
}
