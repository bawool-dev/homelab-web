import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'motion/react';
import {
  ArrowUpRight,
  Database,
  Layers,
  Plus,
  RotateCcw,
  Server,
  Sparkles,
} from 'lucide-react';
import { approach, faq, principles, traits } from '../../content/me';
import type { CoreCompetency, SkillGroup } from '../../types/api';
import { DotGlobe } from './DotGlobe';

/* -------------------------------------------------------------------------- */
/* 1. Blur-to-Sharp Optical Focus Manifesto (Weekends signature!)             */
/* -------------------------------------------------------------------------- */
function RevealWord({
  word,
  range,
  progress,
  accent,
}: {
  word: string;
  range: [number, number];
  progress: MotionValue<number>;
  accent?: boolean;
}) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  const filter = useTransform(progress, range, ['blur(8px)', 'blur(0px)']);
  return (
    <motion.span
      style={{ opacity, filter }}
      className={`inline-block mr-[0.26em] ${accent ? 'text-[#0E9390]' : ''}`}
    >
      {word}
    </motion.span>
  );
}

const STATEMENT_LINES = [
  '근거로 이야기하고,',
  '원리를 이해한 뒤에 넘어가며,',
  '직접 운영해 검증한 기술만 기록합니다.',
];

export function ManifestoSection() {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 88%', 'end 44%'] });

  const totalWords = STATEMENT_LINES.reduce((acc, line) => acc + line.split(' ').length, 0);
  let cursor = 0;

  return (
    <section id="statement" className="w-full bg-white px-5 py-28 sm:px-8 sm:py-40">
      <div ref={ref} className="mx-auto max-w-4xl text-center">
        <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#0E9390] uppercase">
          01 // Philosophy
        </p>
        <p className="mt-6 font-display text-3xl font-bold leading-[1.38] tracking-tight text-[#141619] sm:text-5xl sm:leading-[1.3]">
          {STATEMENT_LINES.map((line) => (
            <span key={line} className="block">
              {line.split(' ').map((word) => {
                const idx = cursor++;
                const isAccent = word.includes('원리를') || word.includes('검증한');
                return reduceMotion ? (
                  <span key={idx} className={`inline-block mr-[0.26em] ${isAccent ? 'text-[#0E9390]' : ''}`}>
                    {word}
                  </span>
                ) : (
                  <RevealWord
                    key={idx}
                    word={word}
                    range={[idx / totalWords, (idx + 1) / totalWords]}
                    progress={scrollYProgress}
                    accent={isAccent}
                  />
                );
              })}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Viewfinder 4-Column Full-Bleed Stage + Rolling Caliper Ruler (iCore!)   */
/* -------------------------------------------------------------------------- */
const STAGE_PILLARS = [
  {
    no: '01',
    code: 'STAGE 01',
    word: 'Dig',
    title: '원인까지 파고들기',
    body: approach[0]?.body || '증상을 고치기 전에 로그와 재현으로 근본 원인을 끝까지 찾습니다.',
    tags: ['#root-cause', '#trace', '#logs'],
    bg: 'radial-gradient(ellipse 90% 80% at 22% 72%, rgba(0, 229, 212, 0.34) 0%, rgba(14, 147, 144, 0.24) 40%, rgba(10, 11, 13, 0.96) 80%)',
  },
  {
    no: '02',
    code: 'STAGE 02',
    word: 'Verify',
    title: '납득할 때까지 검증하기',
    body: approach[1]?.body || '돌아간다고 끝내지 않고 통합 테스트와 복구 리허설로 검증합니다.',
    tags: ['#integration-test', '#rehearsal', '#metrics'],
    bg: 'radial-gradient(ellipse 90% 80% at 48% 38%, rgba(14, 147, 144, 0.42) 0%, rgba(1, 62, 62, 0.42) 45%, rgba(10, 11, 13, 0.96) 82%)',
  },
  {
    no: '03',
    code: 'STAGE 03',
    word: 'Apply',
    title: '오래 가게 적용하기',
    body: approach[2]?.body || 'Docker Compose와 systemd 자동화로 재현 가능한 운영 구조를 남깁니다.',
    tags: ['#docker-compose', '#flyway', '#automation'],
    bg: 'radial-gradient(ellipse 90% 80% at 72% 75%, rgba(0, 229, 212, 0.3) 0%, rgba(1, 62, 62, 0.45) 45%, rgba(10, 11, 13, 0.96) 82%)',
  },
  {
    no: '04',
    code: 'STAGE 04',
    word: 'Operate',
    title: '실전 홈랩에서 운영하기',
    body: 'Proxmox VE 위에서 방화벽·HTTPS·모니터링·백업까지 직접 굴리며 배운 내용을 기록합니다.',
    tags: ['#proxmox', '#tls-1.3', '#uptime-kuma'],
    bg: 'radial-gradient(ellipse 90% 80% at 85% 32%, rgba(143, 227, 219, 0.32) 0%, rgba(14, 147, 144, 0.3) 42%, rgba(10, 11, 13, 0.96) 80%)',
  },
];

function ViewfinderBrackets() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-4 z-10">
      <span className="absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2 border-[#00E5D4]" />
      <span className="absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2 border-[#00E5D4]" />
      <span className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-[#00E5D4]" />
      <span className="absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-[#00E5D4]" />
    </div>
  );
}

export function ApproachStageSection() {
  const [active, setActive] = useState(0);
  const current = STAGE_PILLARS[active];

  return (
    <section aria-labelledby="stage-title" className="relative w-full overflow-hidden bg-[#0A0B0D] text-white">
      {/* Dynamic Full-Bleed Optical Backdrop responding to active column */}
      <motion.div
        key={current.no}
        initial={{ opacity: 0.4 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: current.bg }}
      />

      {/* Top Section Label Bar */}
      <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-3 border-b border-white/10 px-5 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div>
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#00E5D4] uppercase">
            02 // Engineering Stage
          </p>
          <h2 id="stage-title" className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            일하는 네 가지 단계
          </h2>
        </div>
        <p className="max-w-sm text-xs leading-relaxed text-white/60 sm:text-sm">
          각 컬럼에 마우스를 올리거나 클릭하면 해당 단계의 뷰파인더 포커스가 전환됩니다.
        </p>
      </div>

      {/* 4-Column Hairline-Divided Interactive Stage */}
      <div className="relative z-10 grid grid-cols-1 divide-y divide-white/12 md:min-h-[30rem] md:grid-cols-4 md:divide-x md:divide-y-0">
        {STAGE_PILLARS.map((item, idx) => {
          const isOpen = idx === active;
          return (
            <button
              key={item.no}
              type="button"
              onMouseEnter={() => setActive(idx)}
              onFocus={() => setActive(idx)}
              onClick={() => setActive(idx)}
              aria-expanded={isOpen}
              className={`group relative flex flex-col justify-between p-7 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#00E5D4] sm:p-9 ${
                isOpen ? 'bg-white/[0.06]' : 'bg-transparent hover:bg-white/[0.03]'
              }`}
            >
              {isOpen && <ViewfinderBrackets />}

              <div className="relative z-20 flex w-full items-center justify-between">
                <span
                  className={`font-mono text-xs font-bold tracking-widest ${
                    isOpen ? 'text-[#00E5D4]' : 'text-white/45'
                  }`}
                >
                  {item.code}
                </span>
                <span
                  className={`h-2 w-2 rounded-full transition-colors ${
                    isOpen ? 'bg-[#00E5D4] shadow-[0_0_10px_#00E5D4]' : 'bg-white/20'
                  }`}
                />
              </div>

              <div className="relative z-20 mt-10 md:mt-16">
                <h3 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {item.word}
                </h3>
                <p className="mt-2 text-sm font-semibold text-[#8FE3DB]">{item.title}</p>
                <p
                  className={`mt-3 text-sm leading-relaxed transition-opacity duration-300 ${
                    isOpen ? 'text-white/85 opacity-100' : 'text-white/55 opacity-80'
                  }`}
                >
                  {item.body}
                </p>

                <div className="mt-5 flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                        isOpen
                          ? 'bg-[#0E9390] text-white'
                          : 'border border-white/15 bg-white/[0.04] text-white/55'
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Continuous Rolling Caliper / Micrometer Ruler along Bottom Edge (iCore!) */}
      <div className="relative z-10 overflow-hidden border-t border-white/12 bg-[#07080A] py-3">
        <div className="animate-ruler-roll items-center gap-8 font-mono text-[11px] tracking-widest text-white/45">
          {Array.from({ length: 12 }, (_, i) => {
            const p = STAGE_PILLARS[i % STAGE_PILLARS.length];
            return (
              <div key={i} className="flex shrink-0 items-center gap-5">
                <span className="text-[#00E5D4]">
                  {p.code} // {p.word.toUpperCase()}
                </span>
                <span className="flex items-end gap-1.5" aria-hidden="true">
                  <span className="h-3 w-px bg-white/35" />
                  <span className="h-1.5 w-px bg-white/20" />
                  <span className="h-1.5 w-px bg-white/20" />
                  <span className="h-2.5 w-px bg-[#00E5D4]/70" />
                  <span className="h-1.5 w-px bg-white/20" />
                  <span className="h-1.5 w-px bg-white/20" />
                  <span className="h-3 w-px bg-white/35" />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. 3-Tone Staggered Hardware Bento (iCore Solution Bento!)                 */
/* -------------------------------------------------------------------------- */
export function PrecisionBentoSection() {
  const cards = [
    {
      kicker: '01 // CLARITY',
      title: '근거 중심 분석',
      body: traits[0]?.strength + ' — ' + traits[0]?.tradeoff,
      note: 'Log · Trace · Root Cause',
      theme: 'bg-[#F4F8F8] text-[#141619] border-[#DCE4E4]',
      dotColor: 'text-[#0E9390]',
      divider: 'border-[#DCE4E4]',
      subText: 'text-[#5A6468]',
      offset: 'lg:mt-0',
    },
    {
      kicker: '02 // PRECISION',
      title: '원리 기반 검증',
      body: traits[1]?.strength + ' — ' + traits[1]?.tradeoff,
      note: 'Benchmark · Integration Test',
      theme: 'bg-[#0E9390] text-white border-[#0E9390]',
      dotColor: 'text-[#00E5D4]',
      divider: 'border-white/25',
      subText: 'text-white/85',
      offset: 'lg:mt-10',
    },
    {
      kicker: '03 // RESILIENCE',
      title: '끝까지 책임지는 운영',
      body: traits[2]?.strength + ' — ' + traits[2]?.tradeoff,
      note: 'Backup · Recovery · Security',
      theme: 'bg-[#013E3E] text-white border-[#013E3E]',
      dotColor: 'text-[#00E5D4]',
      divider: 'border-white/20',
      subText: 'text-[#8FE3DB]',
      offset: 'lg:mt-20',
    },
  ];

  return (
    <section
      className="relative w-full overflow-hidden bg-white px-5 py-24 sm:px-8 sm:py-36"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 60% 45% at 85% 20%, rgba(234, 255, 254, 0.9) 0%, rgba(255, 255, 255, 0) 70%)',
      }}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
        {/* Left Editorial Intro */}
        <div className="lg:col-span-4 lg:sticky lg:top-28">
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#0E9390] uppercase">
            03 // Mindset &amp; Tradeoffs
          </p>
          <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight text-[#141619] sm:text-5xl">
            Faster, Clearer,
            <br />
            and More Reliable.
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-[#5A6468] sm:text-base">
            장점만 나열하지 않고 강점과 그 대가(Tradeoff)를 함께 인식하며 균형 있는 엔지니어링 결정을 내립니다.
          </p>

          <Link
            to="/about"
            className="mt-8 inline-flex items-center gap-2 bg-[#141619] px-6 py-3 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-[#0E9390]"
          >
            About Overview
            <ArrowUpRight className="h-4 w-4" />
          </Link>

          {/* Compact Additional Traits List */}
          <dl className="mt-10 space-y-3 border-t border-[#DCE4E4] pt-6">
            {traits.slice(3).map((t) => (
              <div key={t.trait} className="flex items-baseline justify-between gap-4 text-xs">
                <dt className="font-mono font-bold text-[#0E9390]">{t.trait}</dt>
                <dd className="text-right text-[#5A6468]">{t.strength}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Right 3-Tone Staggered Hardware Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 lg:col-span-8">
          {cards.map((c, idx) => (
            <motion.article
              key={c.kicker}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: idx * 0.1 }}
              className={`flex min-h-[21rem] flex-col justify-between rounded-2xl border p-6 sm:p-7 ${c.theme} ${c.offset}`}
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[11px] font-bold tracking-widest opacity-80">
                  {c.kicker}
                </span>
                <span className={`step-dots ${c.dotColor}`} aria-hidden="true" />
              </div>

              <div className="my-8">
                <h3 className="font-display text-2xl font-bold tracking-tight">{c.title}</h3>
                <p className={`mt-3 text-sm leading-relaxed ${c.subText}`}>{c.body}</p>
              </div>

              <div className={`border-t pt-4 text-right font-mono text-[11px] ${c.divider} ${c.subText}`}>
                {c.note}
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Deep Dark Split Scrollytelling (Cyan Illuminated Progress Bar!)         */
/* -------------------------------------------------------------------------- */
interface CompetencyBlock {
  title: string;
  description: string;
  tags: string[];
  layerLabel: string;
  layerStatus: string;
}

const DEFAULT_TAGS = [
  ['Java 21', 'Spring Boot 3.4', 'Spring Security', 'MariaDB 11.4'],
  ['Proxmox VE', 'Ubuntu 24.04', 'Docker Compose', 'Nginx TLS 1.3'],
  ['UFW Firewall', 'systemd Timer', 'Backup Rehearsal', 'Uptime Kuma'],
  ['React 19', 'TypeScript', 'Tailwind v4', 'Motion'],
];

const LAYER_META = [
  { label: 'Application & API Layer', status: 'SPRING BOOT · HEALTHY' },
  { label: 'Virtualization & Container', status: 'PROXMOX PVE01 · RUNNING' },
  { label: 'Security & Resilience', status: 'TLS 1.3 · AUTO BACKUP' },
  { label: 'Interactive Frontend', status: 'VITE 8 · REACT 19' },
];

export function CoreScrollytellingSection({
  competencies,
}: {
  competencies: CoreCompetency[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const sourceList: CompetencyBlock[] =
    competencies.length > 0
      ? competencies.map((c, idx) => ({
          title: c.title,
          description: c.description,
          tags: DEFAULT_TAGS[idx % DEFAULT_TAGS.length],
          layerLabel: LAYER_META[idx % LAYER_META.length].label,
          layerStatus: LAYER_META[idx % LAYER_META.length].status,
        }))
      : principles.map((p, idx) => ({
          title: p.title,
          description: p.body,
          tags: DEFAULT_TAGS[idx % DEFAULT_TAGS.length],
          layerLabel: LAYER_META[idx % LAYER_META.length].label,
          layerStatus: LAYER_META[idx % LAYER_META.length].status,
        }));

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 65%', 'end 65%'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const next = Math.min(
      sourceList.length - 1,
      Math.max(0, Math.round(latest * (sourceList.length - 1))),
    );
    setActiveIdx(next);
  });

  const activeItem = sourceList[activeIdx] || sourceList[0];

  return (
    <section
      ref={containerRef}
      className="relative w-full bg-[#0A0B0D] px-5 py-24 text-white sm:px-8 sm:py-36"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-96"
        style={{
          background:
            'radial-gradient(ellipse 60% 55% at 22% 0%, rgba(14, 147, 144, 0.22) 0%, rgba(10, 11, 13, 0) 70%)',
        }}
      />

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 gap-12 lg:grid-cols-[1fr_1px_1fr] lg:gap-14">
        {/* Left Sticky Architecture Card */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#00E5D4] uppercase">
            04 // Core Architecture
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
            운영은 단단하게,
            <br />
            구조는 명확하게.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/65 sm:text-base">
            코드 한 줄이 실제 컨테이너·방화벽·HTTPS·백업까지 이어지는 전체 스택을 직접 설계하고 검증합니다.
          </p>

          <div className="neon-glass-card mt-9 overflow-hidden rounded-3xl p-5 sm:p-6">
            <div className="relative flex items-center justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#00E5D4]" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
                <span className="ml-2 font-mono text-[11px] text-white/65">bwlab.dev // live-stack</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0E9390]/25 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#8FE3DB]">
                <Sparkles className="h-3 w-3 text-[#00E5D4]" />
                {activeItem.layerStatus}
              </span>
            </div>

            <div className="relative mt-5 space-y-2.5">
              {[
                { icon: Server, name: 'Nginx Reverse Proxy', detail: 'TLS 1.3 · Rate Limit · /actuator 403' },
                { icon: Layers, name: 'Spring Boot 3.4 App', detail: 'Java 21 · Session CSRF · Non-root UID 1001' },
                { icon: Database, name: 'MariaDB 11.4 + Backup', detail: 'Flyway · systemd Persistent Daily Dump' },
              ].map((node, nIdx) => {
                const NodeIcon = node.icon;
                const focused = activeIdx % 3 === nIdx;
                return (
                  <div
                    key={node.name}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-all duration-300 ${
                      focused
                        ? 'border-[#00E5D4]/75 bg-white text-[#141619]'
                        : 'border-white/10 bg-white/[0.04] text-white/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          focused ? 'bg-[#0E9390] text-white' : 'bg-white/10 text-white/75'
                        }`}
                      >
                        <NodeIcon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold sm:text-sm">{node.name}</p>
                        <p
                          className={`truncate font-mono text-[11px] ${
                            focused ? 'text-[#5A6468]' : 'text-white/50'
                          }`}
                        >
                          {node.detail}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        focused
                          ? 'bg-[#0E9390]/12 text-[#0E9390]'
                          : 'bg-white/10 text-white/55'
                      }`}
                    >
                      UP
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="relative mt-4 flex items-center justify-between pt-1 font-mono text-[11px] text-white/50">
              <span>{activeItem.layerLabel}</span>
              <span>
                0{activeIdx + 1} / 0{sourceList.length}
              </span>
            </div>
          </div>
        </div>

        {/* Center 1px Divider + Illuminated Cyan Progress Bar */}
        <div className="relative hidden lg:block" aria-hidden="true">
          <div className="absolute inset-y-0 left-0 w-px bg-white/12" />
          <motion.div
            className="absolute left-0 top-0 h-full w-[2px] -translate-x-[0.5px] origin-top bg-gradient-to-b from-[#00E5D4] via-[#0E9390] to-[#00E5D4] shadow-[0_0_16px_#00E5D4]"
            style={{ scaleY: scrollYProgress }}
          />
        </div>

        {/* Right Scrolling Blocks */}
        <div className="space-y-8 lg:space-y-16 lg:py-8">
          {sourceList.map((item, idx) => {
            const isActive = idx === activeIdx;
            return (
              <div
                key={`${item.title}-${idx}`}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`rounded-3xl border p-6 transition-all duration-500 sm:p-8 ${
                  isActive
                    ? 'border-[#00E5D4]/35 bg-white/[0.05] opacity-100'
                    : 'border-white/5 bg-transparent opacity-55 hover:opacity-85'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`font-mono text-xs font-bold ${
                      isActive ? 'text-[#00E5D4]' : 'text-white/40'
                    }`}
                  >
                    0{idx + 1}
                  </span>
                  <span className="h-px flex-1 bg-white/10" />
                  <span className="font-mono text-[11px] text-white/45">{item.layerLabel}</span>
                </div>

                <h3 className="mt-5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-white/70 sm:text-base">
                  {item.description}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`rounded-full border px-3 py-1 font-mono text-xs font-medium transition-colors ${
                        isActive
                          ? 'border-[#00E5D4]/55 bg-[#0E9390]/20 text-[#8FE3DB]'
                          : 'border-white/15 bg-white/[0.03] text-white/55'
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Layered Giant Type Behind Telemetry KPI Cards (Weekends Achieve!)       */
/* -------------------------------------------------------------------------- */
const TELEMETRY_KPIS = [
  { label: 'HOMELAB HOST', value: '48GB', sub: 'Proxmox VE 9.3 · i5-14450HX', accent: 'bg-[#0E9390] text-white', subClass: 'text-white/85', labelClass: 'text-white/80', dotClass: 'text-[#00E5D4]', tilt: -1.5 },
  { label: 'BACKEND TESTS', value: '20/20', sub: 'Spring Boot 3.4 Integration Pass', accent: 'bg-[#013E3E] text-white', subClass: 'text-[#8FE3DB]', labelClass: 'text-[#8FE3DB]', dotClass: 'text-[#00E5D4]', tilt: 1.5 },
  { label: 'TRANSPORT SECURITY', value: 'TLS 1.3', sub: 'Let’s Encrypt · UFW · /actuator 403', accent: 'bg-[#0A0B0D] text-white border border-[#00E5D4]/45', subClass: 'text-white/75', labelClass: 'text-[#00E5D4]', dotClass: 'text-[#00E5D4]', tilt: 1.2 },
  { label: 'RECOVERY PIPELINE', value: 'DAILY', sub: 'systemd Persistent Backup + Rehearsal', accent: 'bg-[#E6F7F5] text-[#013E3E] border border-[#0E9390]/30', subClass: 'text-[#013E3E]/80', labelClass: 'text-[#0E9390]', dotClass: 'text-[#0E9390]', tilt: -1.2 },
];

export function TelemetryAchieveSection() {
  return (
    <section className="relative overflow-hidden bg-[#141619] px-5 py-28 text-white sm:px-8 sm:py-36">
      {/* Giant Background Display Typography layered BEHIND KPI cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none"
      >
        <p className="text-center font-display text-[17vw] font-black leading-[0.88] tracking-[-0.04em] text-white/[0.05] sm:text-[13vw]">
          SYSTEM
          <br />
          TELEMETRY
        </p>
      </div>

      <div className="relative z-10 mx-auto max-w-5xl">
        <div className="text-center">
          <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#00E5D4] uppercase">
            05 // Verified Metrics
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            실제 홈랩에서 운영 중인 수치
          </h2>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {TELEMETRY_KPIS.map((kpi, idx) => (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 36, rotate: kpi.tilt * 2 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -4 }}
              className={`flex min-h-[12.5rem] flex-col justify-between rounded-3xl p-7 sm:p-8 ${kpi.accent}`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-mono text-[11px] font-bold tracking-widest ${kpi.labelClass}`}>
                  {kpi.label}
                </span>
                <span className={`step-dots ${kpi.dotClass}`} aria-hidden="true" />
              </div>

              <div className="mt-8">
                <p className="font-display text-5xl font-black tracking-tight sm:text-6xl">
                  {kpi.value}
                </p>
                <p className={`mt-2 font-mono text-xs ${kpi.subClass}`}>{kpi.sub}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Interactive Draggable Tech Stack Playground (Weekends Matter.js vibe!)  */
/* -------------------------------------------------------------------------- */
const FALLBACK_STACK = [
  'Java 21',
  'Spring Boot 3.4',
  'Spring Security',
  'Spring Data JPA',
  'MariaDB 11.4',
  'Flyway',
  'React 19',
  'TypeScript',
  'Tailwind CSS',
  'Vite 8',
  'Proxmox VE',
  'Ubuntu 24.04',
  'Docker Compose',
  'Nginx TLS 1.3',
  'UFW Firewall',
  'systemd Timer',
  'Uptime Kuma',
  'Cloudflare DNS',
];

export function StackPlaygroundSection({ skills }: { skills: SkillGroup[] }) {
  const trayRef = useRef<HTMLDivElement>(null);
  const [resetKey, setResetKey] = useState(0);

  const flatItems = skills.flatMap((g) => g.items).filter(Boolean);
  const items = flatItems.length >= 6 ? flatItems : FALLBACK_STACK;

  return (
    <section className="w-full bg-white px-5 py-24 text-[#141619] sm:px-8 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#0E9390] uppercase">
              06 // Interactive Stack Rack
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#141619] sm:text-5xl">
              다루는 기술 스택 플레이그라운드
            </h2>
            <p className="mt-2 text-sm text-[#5A6468]">
              각 기술 칩을 마우스로 잡아서 자유롭게 옮겨 볼 수 있습니다.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setResetKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#DCE4E4] bg-[#F4F8F8] px-4 py-2 font-mono text-xs font-semibold text-[#141619] transition-colors hover:border-[#0E9390] hover:bg-[#0E9390] hover:text-white sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            배치 초기화
          </button>
        </div>

        {/* Bounded Interactive Drag Tray */}
        <div
          key={resetKey}
          ref={trayRef}
          className="relative mt-10 flex min-h-[19rem] flex-wrap content-center items-center justify-center gap-3 overflow-hidden rounded-[2rem] border border-[#DCE4E4] bg-[#F4F8F8] p-6 sm:min-h-[22rem] sm:gap-3.5 sm:p-10"
          style={{
            backgroundImage:
              'radial-gradient(rgba(14, 147, 144, 0.14) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        >
          {items.map((tech, idx) => {
            const variant =
              idx % 5 === 0
                ? 'bg-[#0E9390] text-white border-[#0E9390] hover:bg-[#141619] hover:border-[#141619]'
                : idx % 5 === 2
                  ? 'bg-[#013E3E] text-[#8FE3DB] border-[#013E3E] hover:bg-[#0E9390] hover:text-white'
                  : 'bg-white text-[#141619] border-[#DCE4E4] hover:border-[#0E9390] hover:bg-[#141619] hover:text-white';
            const shape = idx % 4 === 0 ? 'rounded-2xl px-6 py-3.5 text-sm sm:text-base' : 'rounded-full px-5 py-2.5 text-xs sm:text-sm';

            return (
              <motion.div
                key={`${tech}-${idx}`}
                drag
                dragConstraints={trayRef}
                dragElastic={0.18}
                whileHover={{ scale: 1.06 }}
                whileDrag={{ scale: 1.1, zIndex: 30, cursor: 'grabbing' }}
                initial={{ opacity: 0, scale: 0.88, y: -16 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.03, 0.45) }}
                className={`cursor-grab select-none border font-mono font-semibold shadow-xs transition-colors active:cursor-grabbing ${variant} ${shape}`}
              >
                {tech}
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Dark 3D Dotted Globe + Neon-Cyan Fade Glass FAQ Stage (iCore FAQ!)      */
/* -------------------------------------------------------------------------- */
export function FaqSection({ dark = true }: { dark?: boolean }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      aria-labelledby="faq-title"
      className={
        dark
          ? 'relative w-full overflow-hidden border-t border-white/10 bg-[#0A0B0D] px-5 py-24 text-white sm:px-8 sm:py-36'
          : 'w-full'
      }
    >
      {/* iCore-inspired 3D Cyan Dotted Globe floating behind dark FAQ */}
      {dark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/2 h-[32rem] w-[32rem] -translate-y-1/2 opacity-85 sm:-right-16 sm:h-[44rem] sm:w-[44rem]"
        >
          <DotGlobe variant="dark" className="h-full w-full" />
        </div>
      )}

      <div
        className={
          dark
            ? 'relative z-10 mx-auto grid max-w-7xl gap-10 lg:grid-cols-[20rem_1fr] lg:gap-16'
            : 'grid gap-8 lg:grid-cols-[18rem_1fr] lg:gap-12'
        }
      >
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#00E5D4] uppercase">
            07 // FAQ &amp; Guide
          </p>
          <h2
            id="faq-title"
            className={`mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl ${
              dark ? 'text-white' : 'text-[#141619]'
            }`}
          >
            자주 받는 질문
          </h2>
          <p className={`mt-3 text-sm leading-relaxed ${dark ? 'text-white/65' : 'text-[#5A6468]'}`}>
            홈랩 구성과 기술 기록 원칙에 대해 자주 묻는 내용을 정리했습니다.
          </p>
        </div>

        <ul className="max-w-3xl space-y-3.5">
          {faq.map((item, idx) => {
            const open = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <li
                key={item.q}
                className={
                  dark
                    ? `overflow-hidden rounded-2xl transition-all duration-300 ${
                        open ? 'neon-glass-card' : 'neon-glass-card neon-glass-card-subtle'
                      }`
                    : `overflow-hidden rounded-2xl border transition-colors duration-300 ${
                        open
                          ? 'border-[#0E9390] bg-white'
                          : 'border-[#DCE4E4] bg-[#F4F8F8] hover:border-[#0E9390]/45'
                      }`
                }
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(open ? null : idx)}
                  aria-expanded={open}
                  aria-controls={panelId}
                  className={`flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-base font-semibold transition-colors sm:px-7 sm:py-6 ${
                    dark ? 'text-white' : 'text-[#141619]'
                  }`}
                >
                  <span className="flex items-start gap-3">
                    <span className="pt-0.5 font-mono text-xs font-bold text-[#00E5D4]">
                      Q{idx + 1}
                    </span>
                    <span>{item.q}</span>
                  </span>
                  <motion.span
                    animate={{ rotate: open ? 45 : 0 }}
                    transition={{ duration: 0.22 }}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                      open
                        ? 'border-[#00E5D4] bg-[#0E9390] text-white'
                        : dark
                          ? 'border-white/18 text-white/75'
                          : 'border-[#DCE4E4] bg-white text-[#141619]'
                    }`}
                    aria-hidden="true"
                  >
                    <Plus className="h-4 w-4" />
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      id={panelId}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p
                        className={`px-6 pb-6 pl-14 text-sm leading-relaxed sm:px-7 sm:pb-7 sm:pl-16 sm:text-base ${
                          dark ? 'text-white/80' : 'text-[#5A6468]'
                        }`}
                      >
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
