import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/AuthContext';
import { ADMIN_BUDDY } from '../../content/buddies';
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
  { to: '/admin/assistant', label: '루이 AI 비서', icon: Sparkles, end: false },
];

const ALL_ADMIN_MENUS = [...CMS_MENUS, ...PERSONAL_MENUS];

export function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const activeMenu =
    ALL_ADMIN_MENUS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    ) ?? ALL_ADMIN_MENUS[0];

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
      sessionStorage.removeItem('bwlab:louis-chat:v1');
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
          <Link
            to="/admin/assistant"
            title="루이 비서실 놀러 가기 🦴"
            className="group block overflow-hidden rounded-2xl border border-[#D6D1EC] bg-gradient-to-b from-[#F5F2FC] to-white px-3 py-2.5 transition-colors hover:border-[#7D76A8]"
          >
            <div className="flex items-center gap-2.5">
              <img
                src={ADMIN_BUDDY.sprites.main}
                alt={ADMIN_BUDDY.displayName}
                className="animate-louis-breathe h-12 w-12 shrink-0 select-none object-contain drop-shadow-[0_3px_6px_rgba(86,78,133,0.18)] transition-transform group-hover:scale-110"
                draggable={false}
              />
              <div className="min-w-0">
                <p className="font-display text-xs font-extrabold text-[#564E85]">
                  {ADMIN_BUDDY.displayName}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-[#6E6257]">
                  심심해~ 비서실 놀러 와! 🦴
                </p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-[#ECE7F8] pt-2 text-[11px] text-[#8C7E71]">
              <span>관리자</span>
              <strong className="font-mono text-[#2B2520]">{user.username}</strong>
            </div>
          </Link>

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

      {/* Mobile Top Nav + Grouped Drawer */}
      {/* Note: backdrop-blur-md를 <header>가 아닌 내부 바에 두어 하위 fixed 딤드의 containing block 왜곡 방지 */}
      <header className="sticky top-0 z-40 border-b border-[#E8DFD3] lg:hidden">
        <div className="relative z-40 flex items-center justify-between gap-2 bg-[#FAF8F3]/95 px-4 py-3 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link to="/admin" className="inline-flex shrink-0 items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E2D6C5] bg-white shadow-2xs">
                <TinyBugTrioIcon className="h-6 w-6" />
              </span>
              <span className="font-display text-base font-extrabold tracking-tight text-[#2B2520]">
                BW<span className="text-[#7A9E7E]">.</span>lab
              </span>
            </Link>
            <span className="text-[#D4C6B4]">/</span>
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-full border border-[#E2D6C5] bg-white px-2.5 py-1 text-xs font-bold text-[#2B2520]">
              <activeMenu.icon className="h-3.5 w-3.5 shrink-0 text-[#5B8A68]" />
              <span className="truncate">{activeMenu.label}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? '관리자 메뉴 닫기' : '관리자 메뉴 열기'}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E2D6C5] bg-white px-3 py-1.5 text-xs font-bold text-[#2B2520] shadow-2xs transition-colors hover:border-[#2B2520]"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span>{mobileMenuOpen ? '닫기' : '메뉴'}</span>
          </button>
        </div>

        {mobileMenuOpen && (
          <>
            <div
              className="fixed inset-0 top-[57px] z-30 bg-[#2B2520]/35 backdrop-blur-[1px]"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="모바일 관리자 메뉴"
              className="relative z-40 max-h-[calc(100dvh-57px)] space-y-4 overflow-y-auto border-t border-[#E8DFD3] bg-[#FAF8F3] px-4 py-4 shadow-xl"
            >
              <div className="space-y-2">
                <p className="px-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#9B8E80]">
                  CMS · 콘텐츠 관리
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {CMS_MENUS.map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                          isActive
                            ? 'border-[#2B2520] bg-[#2B2520] text-[#FAF7F2] shadow-2xs'
                            : 'border-[#E8DFD3] bg-white text-[#4A4038] hover:border-[#D5C7B6] hover:bg-[#F4EFE6]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-[#E8DFD3] pt-3">
                <p className="px-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#5B8A68]">
                  Personal · 비공개 스튜디오
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {PERSONAL_MENUS.map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                          isActive
                            ? 'border-[#2B2520] bg-[#2B2520] text-[#FAF7F2] shadow-2xs'
                            : 'border-[#E8DFD3] bg-white text-[#4A4038] hover:border-[#CEE0D0] hover:bg-[#EEF4EF]/60'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8DFD3] pt-3 text-xs">
                <span className="font-mono text-[11px] text-[#8C7E71]">
                  관리자 <strong className="text-[#2B2520]">{user.username}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    to="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#CEE0D0] bg-[#EEF4EF] px-3 py-1.5 font-semibold text-[#4F7253]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    공개 사이트
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleLogout();
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-3 py-1.5 font-semibold text-[#B84734]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    로그아웃
                  </button>
                </div>
              </div>
            </nav>
          </>
        )}
      </header>

      <main className="bg-notebook-dots min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
