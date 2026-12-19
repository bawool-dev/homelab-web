import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, ArrowUpRight, ExternalLink, Mail, Terminal, X } from 'lucide-react';
import { publicApi } from '../../api/publicApi';

interface SiteSummary {
  name: string;
  headline: string;
  email: string | null;
  githubUrl: string | null;
}

const NAV_LINKS = [
  { to: '/', label: 'Home', desc: '메인 홈 & 핵심 소개', end: true, badge: null },
  { to: '/about', label: 'About', desc: '경력 · 기술 스택 · 연락처', end: false, badge: null },
  { to: '/lab', label: 'IT Lab', desc: '홈랩 구축기 & 트러블슈팅', end: false, badge: 'LAB' },
  { to: '/projects', label: 'Projects', desc: '개발 · 인프라 포트폴리오', end: false, badge: 'DEV' },
];

function GridDotsIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="4.5" cy="4.5" r="1.7" />
      <circle cx="11.5" cy="4.5" r="1.7" />
      <circle cx="4.5" cy="11.5" r="1.7" />
      <circle cx="11.5" cy="11.5" r="1.7" />
    </svg>
  );
}

/** iCore-inspired rising scattered teal/mint dot constellation for footer */
const FOOTER_DOTS = [
  { x: '72%', y: '18%', s: 4, c: '#8FE3DB', o: 0.7 },
  { x: '78%', y: '34%', s: 6, c: '#0E9390', o: 0.45 },
  { x: '84%', y: '14%', s: 3, c: '#00E5D4', o: 0.85 },
  { x: '88%', y: '42%', s: 5, c: '#0E9390', o: 0.6 },
  { x: '93%', y: '26%', s: 4, c: '#8FE3DB', o: 0.75 },
  { x: '96%', y: '54%', s: 6, c: '#013E3E', o: 0.35 },
  { x: '81%', y: '62%', s: 4, c: '#0E9390', o: 0.5 },
  { x: '75%', y: '74%', s: 5, c: '#8FE3DB', o: 0.65 },
  { x: '91%', y: '76%', s: 3, c: '#0E9390', o: 0.7 },
  { x: '68%', y: '48%', s: 3, c: '#8FE3DB', o: 0.5 },
];

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [site, setSite] = useState<SiteSummary>({
    name: 'BW',
    headline: '인프라 운영과 백엔드 개발을 함께 다루는 IT 엔지니어',
    email: null,
    githubUrl: null,
  });

  const location = useLocation();
  const lastScrollY = useRef(0);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolledPastHero(y > 260);
      setShowScrollTop(y > 420);

      if (menuOpen) {
        setHeaderVisible(true);
      } else if (y < 80) {
        setHeaderVisible(true);
      } else if (y > lastScrollY.current + 8) {
        setHeaderVisible(false);
      } else if (y < lastScrollY.current - 6) {
        setHeaderVisible(true);
      }
      lastScrollY.current = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    let active = true;
    publicApi
      .getProfile()
      .then((profile) => {
        if (active) {
          setSite({
            name: profile.name,
            headline: profile.headline,
            email: profile.email,
            githubUrl: profile.githubUrl,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const brandName = `${site.name}.lab`;

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#141619]">
      {/* Smart Hiding Adaptive Header */}
      <motion.header
        initial={false}
        animate={{ y: headerVisible ? 0 : -96, opacity: headerVisible ? 1 : 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-8 sm:pt-5"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          {/* Left Precision Optical Brand Mark — Unified BW■lab */}
          <Link
            to="/"
            className={`pointer-events-auto inline-flex items-center rounded-full border border-white/12 px-4 py-2 font-display text-lg font-extrabold tracking-tight text-white backdrop-blur-md transition-all duration-300 hover:border-[#00E5D4]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E9390] sm:text-xl ${
              scrolledPastHero ? 'bg-[#0A0B0D]/92' : 'bg-[#0A0B0D]/55'
            }`}
          >
            <span className="inline-flex items-baseline">
              <span>{site.name}</span>
              <span className="mx-[2px] inline-block h-[0.26em] w-[0.26em] bg-[#00E5D4] shadow-[0_0_8px_rgba(0,229,212,0.75)]" aria-hidden="true" />
              <span>lab</span>
            </span>
          </Link>

          {/* Right Obsidian Pill Control Cluster */}
          <div ref={menuContainerRef} className="pointer-events-auto relative">
            <div className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0A0B0D]/92 p-1.5 backdrop-blur-md">
              <Link
                to="/lab"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0E9390] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A7573] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5D4] sm:px-4 sm:text-[13px]"
              >
                <span className="h-1.5 w-1.5 bg-[#00E5D4]" />
                <span>IT Lab</span>
              </Link>

              <Link
                to="/projects"
                className="hidden items-center rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#141619] transition-colors hover:bg-[#F4F8F8] sm:inline-flex"
              >
                Projects
              </Link>

              <Link
                to="/about"
                className="hidden items-center rounded-full px-3.5 py-2 text-[13px] font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white md:inline-flex"
              >
                About
              </Link>

              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label={menuOpen ? '전체메뉴 닫기' : '전체메뉴 열기'}
                aria-expanded={menuOpen}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#141619] transition-transform duration-200 hover:scale-[1.03] hover:bg-[#F4F8F8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5D4]"
              >
                {menuOpen ? <X className="h-4 w-4" /> : <GridDotsIcon className="h-4 w-4" />}
              </button>
            </div>

            {/* Floating Dual-Panel White Menu Dropdown */}
            <AnimatePresence>
              {menuOpen && (
                <motion.nav
                  initial={{ opacity: 0, y: -10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.97 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  aria-label="전체 메뉴"
                  className="absolute right-0 mt-2.5 w-72 space-y-2 sm:w-80"
                >
                  <div className="overflow-hidden rounded-3xl border border-[#DCE4E4] bg-white p-3 shadow-[0_18px_40px_rgba(10,11,13,0.14)]">
                    <div className="flex items-center justify-between px-3 pb-2 pt-1">
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#5A6468]">
                        {brandName} Index
                      </p>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#0E9390]">
                        <span className="h-1.5 w-1.5 bg-[#00E5D4]" />
                        ONLINE
                      </span>
                    </div>
                    <ul className="space-y-0.5">
                      {NAV_LINKS.map((item) => (
                        <li key={item.to}>
                          <NavLink
                            to={item.to}
                            end={item.end}
                            className={({ isActive }) =>
                              `group flex items-center justify-between rounded-2xl px-3 py-2.5 transition-colors ${
                                isActive
                                  ? 'bg-[#013E3E] text-white'
                                  : 'text-[#141619] hover:bg-[#F4F8F8]'
                              }`
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <div>
                                  <span className="flex items-center gap-2 text-sm font-semibold">
                                    {item.label}
                                    {item.badge && (
                                      <span
                                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${
                                          isActive
                                            ? 'bg-[#00E5D4] text-[#013E3E]'
                                            : 'bg-[#0E9390]/12 text-[#0E9390]'
                                        }`}
                                      >
                                        {item.badge}
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    className={`mt-0.5 block text-xs ${
                                      isActive ? 'text-white/70' : 'text-[#5A6468]'
                                    }`}
                                  >
                                    {item.desc}
                                  </span>
                                </div>
                                <ArrowUpRight
                                  className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                                    isActive ? 'text-[#00E5D4]' : 'text-[#5A6468]'
                                  }`}
                                />
                              </>
                            )}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="overflow-hidden rounded-3xl border border-[#DCE4E4] bg-white p-3 shadow-[0_12px_28px_rgba(10,11,13,0.1)]">
                    <p className="px-3 pb-2 pt-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#5A6468]">
                      Connect &amp; System
                    </p>
                    <div className="space-y-0.5 text-sm">
                      {site.githubUrl && (
                        <a
                          href={site.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between rounded-2xl px-3 py-2 font-medium text-[#141619] transition-colors hover:bg-[#F4F8F8]"
                        >
                          <span>GitHub</span>
                          <ExternalLink className="h-3.5 w-3.5 text-[#5A6468]" />
                        </a>
                      )}
                      {site.email && (
                        <a
                          href={`mailto:${site.email}`}
                          className="flex items-center justify-between rounded-2xl px-3 py-2 font-medium text-[#141619] transition-colors hover:bg-[#F4F8F8]"
                        >
                          <span className="truncate pr-2">{site.email}</span>
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#5A6468]" />
                        </a>
                      )}
                      <Link
                        to="/admin/login"
                        className="flex items-center justify-between rounded-2xl px-3 py-2 font-medium text-[#5A6468] transition-colors hover:bg-[#F4F8F8] hover:text-[#141619]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Terminal className="h-3.5 w-3.5 text-[#0E9390]" />
                          Admin Console
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </motion.nav>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.header>

      {/* Main Content */}
      <main className="w-full flex-1">
        <Outlet />
      </main>

      {/* iCore-inspired 50/50 Dual-Tone Split CTA Banner */}
      <section className="grid w-full grid-cols-1 border-t border-[#DCE4E4] md:grid-cols-2">
        {/* Left Cleanroom Light Panel */}
        <Link
          to="/lab"
          className="group relative flex min-h-[18rem] flex-col justify-between overflow-hidden bg-[#F4F8F8] px-7 py-12 text-[#141619] transition-colors hover:bg-[#EAF4F4] sm:min-h-[21rem] sm:px-12 sm:py-16"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(14,147,144,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(14,147,144,0.06) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#0E9390]">
              01 // Knowledge Archive
            </span>
            <span className="step-dots text-[#0E9390]" aria-hidden="true" />
          </div>

          <div className="mt-10">
            <h2 className="font-display text-2xl font-bold leading-snug tracking-tight text-[#141619] sm:text-4xl">
              직접 구축하고 검증한
              <br />
              홈랩 기술 문서
            </h2>
            <span className="mt-6 inline-flex items-center gap-2 border border-[#141619] bg-[#141619] px-5 py-2.5 text-xs font-semibold text-white transition-all group-hover:border-[#0E9390] group-hover:bg-[#0E9390]">
              IT Lab 바로가기
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </Link>

        {/* Right Deep Petrol Teal Panel */}
        <Link
          to="/about"
          className="group relative flex min-h-[18rem] flex-col justify-between overflow-hidden bg-[#013E3E] px-7 py-12 text-white transition-colors hover:bg-[#024949] sm:min-h-[21rem] sm:px-12 sm:py-16"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 75% 75% at 92% 95%, rgba(0, 229, 212, 0.34) 0%, rgba(14, 147, 144, 0.16) 45%, rgba(1, 62, 62, 0) 75%)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#8FE3DB]">
              02 // Profile &amp; Contact
            </span>
            <span className="step-dots text-[#00E5D4]" aria-hidden="true" />
          </div>

          <div className="mt-10">
            <h2 className="font-display text-2xl font-bold leading-snug tracking-tight text-white sm:text-4xl">
              인프라와 백엔드,
              <br />
              함께 이야기할까요?
            </h2>
            <span className="mt-6 inline-flex items-center gap-2 border border-white/30 bg-white px-5 py-2.5 text-xs font-semibold text-[#013E3E] transition-all group-hover:border-[#00E5D4] group-hover:bg-[#00E5D4]">
              About &amp; 연락처 보기
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </Link>
      </section>

      {/* Cleanroom White Editorial Footer + Dot Constellation + Oversized Wordmark */}
      <footer className="relative overflow-hidden border-t border-[#DCE4E4] bg-white px-5 pb-8 pt-14 text-[#141619] sm:px-8 sm:pb-10 sm:pt-16">
        {/* Scattered Rising Teal/Mint Dot Constellation */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block">
          {FOOTER_DOTS.map((d, idx) => (
            <span
              key={idx}
              className="absolute rounded-full"
              style={{
                left: d.x,
                top: d.y,
                width: d.s,
                height: d.s,
                backgroundColor: d.c,
                opacity: d.o,
              }}
            />
          ))}
        </div>

        <div className="relative mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-8 border-b border-[#DCE4E4] pb-10 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0E9390]">
                <span className="h-2 w-2 bg-[#0E9390]" />
                Self-Hosted on Proxmox VE · Ubuntu 24.04
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#5A6468]">{site.headline}</p>
              <p className="font-mono text-xs text-[#5A6468]">
                © {new Date().getFullYear()} {site.name}. All rights reserved.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold text-[#141619]">
              <Link to="/" className="transition-colors hover:text-[#0E9390]">
                Home
              </Link>
              <Link to="/about" className="transition-colors hover:text-[#0E9390]">
                About
              </Link>
              <Link to="/lab" className="transition-colors hover:text-[#0E9390]">
                IT Lab
              </Link>
              <Link to="/projects" className="transition-colors hover:text-[#0E9390]">
                Projects
              </Link>
              {site.githubUrl && (
                <a
                  href={site.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 transition-colors hover:text-[#0E9390]"
                >
                  GitHub
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <Link
                to="/admin/login"
                className="rounded-full border border-[#DCE4E4] bg-[#F4F8F8] px-3.5 py-1 font-mono text-xs font-semibold text-[#141619] transition-colors hover:border-[#0E9390] hover:bg-[#0E9390] hover:text-white"
              >
                Admin
              </Link>
            </div>
          </div>

          {/* Oversized Edge-to-Edge Editorial Wordmark */}
          <div className="mt-6 select-none overflow-hidden" aria-hidden="true">
            <p className="font-display text-[17vw] font-extrabold leading-[0.86] tracking-[-0.045em] text-[#141619] sm:text-[13vw] lg:text-[11.5rem]">
              {site.name}
              <span className="text-[#0E9390]">.</span>lab
            </p>
          </div>
        </div>
      </footer>

      {/* Crisp Floating Scroll-to-Top Button */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="맨 위로 이동"
            className="fixed bottom-6 right-5 z-40 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#0A0B0D] text-white shadow-lg transition-colors hover:border-[#00E5D4] hover:bg-[#0E9390] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00E5D4] sm:right-7"
          >
            <ArrowUp className="h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
