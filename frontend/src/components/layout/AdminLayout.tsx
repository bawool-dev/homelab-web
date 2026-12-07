import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  FolderGit2,
  UserCog,
  Image as ImageIcon,
  ExternalLink,
  LogOut,
  Terminal,
} from 'lucide-react';
import { useAuth } from '../../hooks/AuthContext';
import { LoadingView } from '../common/StateViews';

const ADMIN_MENUS = [
  { to: '/admin', label: '대시보드', icon: LayoutDashboard, end: true },
  { to: '/admin/posts', label: '게시글 관리', icon: FileText, end: false },
  { to: '/admin/projects', label: '프로젝트 관리', icon: FolderGit2, end: false },
  { to: '/admin/profile', label: '프로필 관리', icon: UserCog, end: false },
  { to: '/admin/media', label: '이미지 관리', icon: ImageIcon, end: false },
];

export function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingView label="인증 상태 확인 중..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-4 lg:flex">
        <div className="space-y-6">
          <Link to="/admin" className="flex items-center gap-2 px-2 py-1 text-base font-bold text-slate-900">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Terminal className="h-4 w-4" />
            </span>
            <span>BW.lab Admin</span>
          </Link>

          <nav className="space-y-1" aria-label="관리자 메뉴">
            {ADMIN_MENUS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="space-y-2 border-t border-slate-200 pt-4 text-sm">
          <div className="px-3 text-xs text-slate-500">
            로그인: <strong className="text-slate-800">{user.username}</strong>
          </div>
          <Link
            to="/"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            공개 사이트 보기
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            로그아웃
          </button>
        </div>
      </aside>

      {/* Mobile Top Nav */}
      <header className="border-b border-slate-200 bg-white lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link to="/admin" className="text-sm font-bold text-slate-900">
            BW.lab Admin
          </Link>
          <div className="flex items-center gap-3 text-xs">
            <Link to="/" className="text-slate-600 hover:text-slate-900">
              사이트 ↗
            </Link>
            <button type="button" onClick={handleLogout} className="font-medium text-red-600">
              로그아웃
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2">
          {ADMIN_MENUS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
