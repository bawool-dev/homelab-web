import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { KeyRound, Menu, Sparkles, X } from 'lucide-react';
import {
  ADMIN_UNLOCK_EVENT,
  DESK_SCENE_IMAGE,
  isAdminEntranceUnlocked,
  openBuddyChat,
} from '../../content/buddies';
import { BuddyChatDrawer } from '../common/BuddyChatDrawer';
import { TinyBugTrioIcon } from '../common/TinyBugTrioIcon';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/lab', label: 'IT Lab', end: false },
  { to: '/projects', label: 'Projects', end: false },
  { to: '/about', label: 'About', end: false },
];

export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(() => isAdminEntranceUnlocked());
  const location = useLocation();

  useEffect(() => {
    const handleUnlock = () => setAdminUnlocked(true);
    window.addEventListener(ADMIN_UNLOCK_EVENT, handleUnlock);
    return () => window.removeEventListener(ADMIN_UNLOCK_EVENT, handleUnlock);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F3] text-[#2B2520]">
      {/* Warm, Practical Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E8DFD3]/90 bg-[#FAF8F3]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-2.5 sm:px-8 sm:py-3">
          {/* Brand Logo with Minimal 3-Color AI Buddies Emblem */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="group inline-flex items-center gap-2.5 rounded-full pr-2 transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A9E7E]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2D6C5] bg-white shadow-xs transition-colors group-hover:border-[#D5C7B6]">
              <TinyBugTrioIcon className="h-8 w-8" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-extrabold tracking-tight text-[#2B2520]">
                BW<span className="text-[#7A9E7E]">.</span>lab
              </span>
              <span className="mt-0.5 font-mono text-[10px] text-[#8C7E71]">
                With AI Buddies
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="메인 메뉴" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#2B2520] text-[#FAF7F2]'
                      : 'text-[#62574D] hover:bg-[#EFE7DA] hover:text-[#2B2520]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openBuddyChat({ buddyId: 'buggy' })}
              className="hidden items-center gap-1.5 rounded-full border border-[#CBE0D1] bg-[#EBF3ED] px-3.5 py-2 text-xs font-semibold text-[#436B4E] transition-all hover:border-[#5B8A68] hover:bg-[#5B8A68] hover:text-white sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI 버디에게 묻기</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="메뉴 열기"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD3] bg-white text-[#2B2520] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E8DFD3] bg-[#FAF7F2] px-5 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#2B2520] text-[#FAF7F2]'
                        : 'text-[#62574D] hover:bg-[#EFE7DA]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openBuddyChat({ buddyId: 'buggy' });
                }}
                className="mt-1 flex items-center justify-center gap-2 rounded-2xl bg-[#5B8A68] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Sparkles className="h-4 w-4" />
                <span>AI Buddies에게 물어보기</span>
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main key={location.pathname} className="flex-1">
        <Outlet />
      </main>

      {/* Warm Cozy Desk Footer */}
      <footer className="mt-12 border-t border-[#E8DFD3] bg-[#F4EFE6] sm:mt-16">
        <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-8 sm:py-12">
          <div className="flex flex-col items-start justify-between gap-7 md:flex-row md:items-end">
            <div className="max-w-md space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E2D6C5] bg-white px-3 py-1 font-mono text-[10.5px] text-[#6E6257] sm:text-[11px]">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#7A9E7E]" />
                <span>Self-Hosted Homelab · Docker · TLS 1.3</span>
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
                BW<span className="text-[#5B8A68]">.</span>lab
              </h2>
              <p className="text-sm leading-relaxed text-[#62574D]">
                문제를 원인부터 파고들고 직접 운영해 보며 배운 기록을 모아 두는 개인 연구실입니다.
                작은 곤충 AI 친구들(buggy · lumo · pip)과 함께 계속 자라나고 있어요.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-[#62574D]">
                <Link to="/lab" className="hover:text-[#5B8A68]">
                  IT Lab
                </Link>
                <Link to="/projects" className="hover:text-[#D45B46]">
                  Projects
                </Link>
                <Link to="/about" className="hover:text-[#D99B26]">
                  About
                </Link>
                {adminUnlocked && (
                  <a
                    href="/admin/login"
                    className="inline-flex items-center gap-1 rounded-full border border-[#CEE0D0] bg-[#EEF4EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#4F7253] transition-colors hover:bg-[#4F7253] hover:text-white"
                  >
                    <KeyRound className="h-3 w-3" />
                    <span>Studio Admin</span>
                  </a>
                )}
              </div>
            </div>

            {/* The Three Buddies Working Together at the Wooden Desk */}
            <div className="flex flex-col items-start md:items-end">
              <img
                src={DESK_SCENE_IMAGE}
                alt="책상 위에서 함께 작업하는 buggy, lumo, pip"
                className="w-60 select-none drop-shadow-[0_8px_16px_rgba(64,48,34,0.12)] sm:w-72"
                draggable={false}
              />
              <p className="mt-2 font-mono text-[11px] text-[#8C7E71]">
                © {new Date().getFullYear()} BW.lab · Crafted with AI Buddies
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating AI RAG Buddy Drawer */}
      <BuddyChatDrawer />
    </div>
  );
}
