import { type MouseEvent, useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowDown } from 'lucide-react';
import heroSculpture from '../../assets/bwlab-hero-3d.jpg';

interface HeroProps {
  name: string;
}

export function Hero({ name }: HeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [bounceCount, setBounceCount] = useState(0);
  const reduceMotion = useReducedMotion();

  // Scroll-linked subtle depth zoom & lift
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const scrollScale = useTransform(scrollYProgress, [0, 1], [1, 1.1]);
  const scrollY = useTransform(scrollYProgress, [0, 1], [0, -40]);
  const scrollOpacity = useTransform(scrollYProgress, [0, 0.88], [1, 0.25]);

  // Smooth spring-driven pointer tracking for subtle 3D parallax & ambient glow
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const smoothX = useSpring(pointerX, { stiffness: 80, damping: 24 });
  const smoothY = useSpring(pointerY, { stiffness: 80, damping: 24 });

  const tiltY = useTransform(smoothX, [0, 100], [-6, 6]);
  const tiltX = useTransform(smoothY, [0, 100], [5, -5]);
  const shiftX = useTransform(smoothX, [0, 100], [-12, 12]);
  const shiftY = useTransform(smoothY, [0, 100], [-8, 8]);

  const spotlightBg = useMotionTemplate`radial-gradient(620px circle at ${smoothX}% ${smoothY}%, rgba(0, 229, 212, 0.18), rgba(14, 147, 144, 0.07) 42%, transparent 72%)`;

  const handleSectionMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (reduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointerX.set(((e.clientX - rect.left) / rect.width) * 100);
    pointerY.set(((e.clientY - rect.top) / rect.height) * 100);
  };

  const triggerCubeBounce = () => setBounceCount((c) => c + 1);

  return (
    <section
      ref={sectionRef}
      onMouseMove={handleSectionMouseMove}
      className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden bg-[#010305] px-5 pb-7 pt-24 text-white sm:px-8 sm:pb-9 sm:pt-28 lg:pt-32"
    >
      {/* Accessible H1 for SEO & Screen Readers */}
      <h1 className="sr-only">{name}.lab — Homelab &amp; Engineering Portfolio</h1>

      {/* Unified Atmospheric Bottom Teal Glow (screen-blended OVER unified #010305 canvas -> zero seam!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 mix-blend-screen"
        style={{
          background:
            'radial-gradient(ellipse 90% 42% at 50% 106%, rgba(14, 147, 144, 0.42) 0%, rgba(1, 62, 62, 0.24) 44%, rgba(1, 3, 5, 0) 78%)',
        }}
      />

      {/* Subtle Ambient Cyan Spotlight */}
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 mix-blend-screen"
          style={{ background: spotlightBg }}
        />
      )}

      {/* Minimal White Slogan — Clean Architectural Header Caption */}
      <motion.p
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-30 mx-auto w-full max-w-7xl text-center font-display text-sm font-medium tracking-[0.26em] text-white/92 uppercase drop-shadow-[0_2px_16px_rgba(255,255,255,0.14)] sm:text-base sm:tracking-[0.28em] md:text-lg lg:text-xl"
      >
        TRACE. UNDERSTAND. BUILD.
      </motion.p>

      {/* Pure Clean 3D BW■lab Sculpture — Positioned Balanced Beneath Slogan */}
      <div className="relative z-10 mx-auto -mt-6 flex w-full max-w-7xl items-start justify-center sm:-mt-20 lg:-mt-40">
        <motion.div
          style={
            reduceMotion
              ? undefined
              : {
                  scale: scrollScale,
                  y: scrollY,
                  opacity: scrollOpacity,
                }
          }
          className="relative w-full max-w-7xl"
        >
          <motion.button
            type="button"
            onClick={triggerCubeBounce}
            aria-label="BW.lab 3D 시그니처"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96, filter: 'blur(10px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            style={
              reduceMotion
                ? undefined
                : {
                    rotateX: tiltX,
                    rotateY: tiltY,
                    x: shiftX,
                    y: shiftY,
                    transformPerspective: 1200,
                  }
            }
            className="relative block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00E5D4]"
          >
            {/* Seamless 4-Edge Feathered Canvas matching #010305 exactly */}
            <div className="relative mx-auto w-full overflow-hidden">
              <div className="relative w-full">
                <img
                  src={heroSculpture}
                  alt={`${name}.lab 3D 티타늄 시그니처 워드마크`}
                  className="mx-auto block w-full select-none object-cover object-center"
                  draggable={false}
                />

                {/* 4-Edge Deep Obsidian Vignette Feathering into #010305 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10"
                  style={{
                    background: [
                      'linear-gradient(to bottom, #010305 0%, rgba(1,3,5,0.65) 14%, rgba(1,3,5,0) 30%, rgba(1,3,5,0) 70%, rgba(1,3,5,0.78) 87%, #010305 100%)',
                      'linear-gradient(to right, #010305 0%, rgba(1,3,5,0.75) 8%, rgba(1,3,5,0) 18%, rgba(1,3,5,0) 82%, rgba(1,3,5,0.75) 92%, #010305 100%)',
                    ].join(', '),
                  }}
                />

                {/* Single Genuine 3D Luminous Cyan Cube (■) sitting flush on the baseline */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[56.6%] top-[71.2%] z-20 w-[5.4%] -translate-x-1/2 -translate-y-full"
                >
                  {/* Subtle teal floor reflection shrinking while cube is airborne */}
                  <span
                    key={`floor-glow-${bounceCount}`}
                    className={`absolute left-1/2 top-[96%] h-[38%] w-[135%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00E5D4]/45 blur-[8px] ${
                      bounceCount > 0 ? 'animate-cube-floor-shadow' : ''
                    }`}
                  />

                  {/* The Single 3D Perspective Cyan Cube — bounces "통-통-통!" on click */}
                  <div
                    key={`bounce-cube-${bounceCount}`}
                    data-testid="bouncy-cyan-cube"
                    className={`relative aspect-square w-full origin-bottom will-change-transform ${
                      bounceCount > 0
                        ? bounceCount % 2 === 0
                          ? 'animate-cube-bounce-r'
                          : 'animate-cube-bounce-l'
                        : ''
                    }`}
                  >
                    <svg
                      viewBox="0 0 100 100"
                      className="h-full w-full overflow-visible drop-shadow-[0_0_18px_rgba(0,229,212,0.85)]"
                    >
                      <defs>
                        <linearGradient id="cube-top-face" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#E6FFFD" />
                          <stop offset="60%" stopColor="#8CF8EE" />
                          <stop offset="100%" stopColor="#2EEBD8" />
                        </linearGradient>
                        <radialGradient id="cube-front-face" cx="42%" cy="42%" r="65%">
                          <stop offset="0%" stopColor="#99FFF6" />
                          <stop offset="52%" stopColor="#1DE9D8" />
                          <stop offset="100%" stopColor="#0AA6A2" />
                        </radialGradient>
                        <linearGradient id="cube-side-face" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#16C4BE" />
                          <stop offset="100%" stopColor="#076E6C" />
                        </linearGradient>
                      </defs>

                      <polygon
                        points="12,18 82,18 92,8 22,8"
                        fill="url(#cube-top-face)"
                        stroke="#E6FFFD"
                        strokeOpacity="0.85"
                        strokeWidth="1.2"
                      />
                      <polygon
                        points="82,18 92,8 92,84 82,94"
                        fill="url(#cube-side-face)"
                        stroke="#7BF5EA"
                        strokeOpacity="0.45"
                        strokeWidth="1"
                      />
                      <rect
                        x="12"
                        y="18"
                        width="70"
                        height="76"
                        rx="3"
                        fill="url(#cube-front-face)"
                        stroke="#CCFFF9"
                        strokeOpacity="0.75"
                        strokeWidth="1.2"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </motion.button>
        </motion.div>
      </div>

      {/* Bottom Clean Bar */}
      <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-2.5 font-mono text-xs text-white/60">
          <span className="h-2 w-2 shrink-0 bg-[#00E5D4] shadow-[0_0_8px_#00E5D4]" />
          <span>Self-Hosted on Proxmox VE · Ubuntu 24.04 · TLS 1.3</span>
        </div>

        <a
          href="#statement"
          className="inline-flex items-center gap-2 self-start rounded-full border border-white/18 bg-[#0A0B0D]/60 px-4 py-2 font-mono text-xs font-medium text-white backdrop-blur-md transition-colors hover:border-[#00E5D4] hover:text-[#00E5D4] sm:self-auto"
        >
          <span>Scroll to explore</span>
          <ArrowDown className="h-3.5 w-3.5 animate-bounce" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
