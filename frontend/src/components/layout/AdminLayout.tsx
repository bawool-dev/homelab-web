import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  FolderGit2,
  UserCog,
  Image as ImageIcon,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Sparkles,
  ExternalLink,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../hooks/AuthContext';
import { DESK_SCENE_IMAGE } from '../../content/buddies';
import { LoadingView } from '../common/StateViews';
import { TinyBugTrioIcon } from '../common/TinyBugTrioIcon';

const CMS_MENUS = [
  { to: '/admin', label: '대시보드', icon: LayoutDashboard, end: true },
  { to: '/admin/posts', label: '게시글 관리', icon: FileText, end: false },
  { to: '/admin/projects', label: '프로젝트 관리', icon: FolderGit2, end: false },
  { to: '/admin/profile', label: '프로필 관리', icon: UserCog, end: false },
  { to: '/admin/media', label: '이미지 관리', icon: ImageIcon, end: false },
];

const PERSONAL_MENUS = [
  { to: '/admin/diary', label: '다이어리', icon: BookOpen, end: false },
  { to: '/admin/schedule', label: '일정 관리', icon: CalendarDays, end: false },
  { to: '/admin/todos', label: '할 일 (TODO)', icon: CheckSquare, end: false },
  { to: '/admin/assistant', label: 'AI 비서', icon: Sparkles, end: false },
];

const ALL_ADMIN_MENUS = [...CMS_MENUS, ...PERSONAL_MENUS];

export function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F3]">
        <LoadingView label="인증 상태 확인 중..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleLogout = async () => {
    try {
      const draftKeys: string[] = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith('bwlab_draft_')) {
          draftKeys.push(key);
        }
      }
      if (draftKeys.length > 0) {
        const confirmed = window.confirm(
          '저장하지 않은 임시 작성 글이 있습니다. 로그아웃하면 지워집니다. 계속할까요?',
        );
        if (!confirmed) {
          return;
        }
        draftKeys.forEach((key) => sessionStorage.removeItem(key));
      }
    } catch {
      // ignore storage errors
    }
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F3] text-[#2B2520] lg:flex-row">
      {/* Desktop Warm Cozy Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#E8DFD3] bg-[#F4EFE6]/85 p-5 lg:flex">
        <div className="space-y-6">
          <Link
            to="/admin"
            className="group inline-flex items-center gap-2.5 rounded-2xl px-1.5 py-1 transition-opacity hover:opacity-95"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2D6C5] bg-white shadow-2xs transition-colors group-hover:border-[#D5C7B6]">
              <TinyBugTrioIcon className="h-8 w-8" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-extrabold tracking-tight text-[#2B2520]">
                BW<span className="text-[#7A9E7E]">.</span>lab
              </span>
              <span className="mt-0.5 font-mono text-[10px] text-[#8C7E71]">
                Studio · Admin
              </span>
            </span>
          </Link>

          <nav className="space-y-4" aria-label="관리자 메뉴">
            <div className="space-y-1">
              <p className="px-3.5 pb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#9B8E80]">
                CMS · 콘텐츠
              </p>
              {CMS_MENUS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#2B2520] text-[#FAF7F2] shadow-2xs'
                        : 'text-[#62574D] hover:bg-[#EFE7DA] hover:text-[#2B2520]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>

            <div className="space-y-1 border-t border-[#E8DFD3] pt-3">
              <p className="px-3.5 pb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#5B8A68]">
                Personal · 비공개
              </p>
              {PERSONAL_MENUS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#2B2520] text-[#FAF7F2] shadow-2xs'
                        : 'text-[#62574D] hover:bg-[#EFE7DA] hover:text-[#2B2520]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </nav>
        </div>

        <div className="space-y-3 border-t border-[#E8DFD3] pt-4 text-sm">
          <div className="overflow-hidden rounded-2xl border border-[#E8DFD3] bg-white/90 px-3 py-2.5">
            <img
              src={DESK_SCENE_IMAGE}
              alt="BW.lab AI Buddies"
              className="mx-auto w-36 select-none opacity-95"
              draggable={false}
            />
            <div className="mt-1.5 flex items-center justify-between border-t border-[#F1EAE0] pt-2 text-[11px] text-[#8C7E71]">
              <span>관리자</span>
              <strong className="font-mono text-[#2B2520]">{user.username}</strong>
            </div>
          </div>

          <div className="space-y-1">
            <Link
              to="/"
              className="flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold text-[#4F7253] transition-colors hover:bg-[#EEF4EF]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              공개 사이트 보기
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold text-[#B84734] transition-colors hover:bg-[#FCEEE9]"
            >
              <LogOut className="h-3.5 w-3.5" />
              로그아웃
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Nav */}
      <header className="sticky top-0 z-30 border-b border-[#E8DFD3] bg-[#FAF8F3]/92 backdrop-blur-md lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link to="/admin" className="inline-flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E2D6C5] bg-white">
              <TinyBugTrioIcon className="h-6 w-6" />
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-[#2B2520]">
              BW<span className="text-[#7A9E7E]">.</span>lab{' '}
              <span className="font-mono text-xs font-semibold text-[#8C7E71]">Admin</span>
            </span>
          </Link>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link to="/" className="text-[#4F7253] hover:text-[#2B2520]">
              사이트 ↗
            </Link>
            <button type="button" onClick={handleLogout} className="text-[#B84734]">
              로그아웃
            </button>
          </div>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto border-t border-[#E8DFD3]/70 px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ALL_ADMIN_MENUS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#2B2520] text-[#FAF7F2]'
                    : 'text-[#62574D] hover:bg-[#EFE7DA]'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="bg-notebook-dots min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
