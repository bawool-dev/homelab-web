import { useEffect, useRef } from 'react';

type Point = [number, number, number, boolean];

function spherePoints(n: number): Point[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r, i % 23 === 0];
  });
}

function ringPoints(n: number, radius: number): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * radius, 0, Math.sin(a) * radius, i % 10 === 0];
  });
}

/** 3D 피보나치 도트 글로브 — 다크 시안 글로우(iCore 스타일) 및 라이트 모드 지원 */
export function DotGlobe({
  className,
  variant = 'dark',
}: {
  className?: string;
  variant?: 'dark' | 'light';
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const baseColor = variant === 'dark' ? '#8FE3DB' : '#141619';
    const accentColor = variant === 'dark' ? '#00E5D4' : '#0E9390';

    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const points = [...spherePoints(1050), ...ringPoints(200, 1.42)];
    const ringStart = 1050;
    let spin = 0;
    let tiltX = 0;
    let tiltY = 0;
    let targetX = 0;
    let targetY = 0;
    let raf = 0;
    let visible = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;

      const radius = Math.min(w, h) * 0.34;
      tiltX += (targetX - tiltX) * 0.05;
      tiltY += (targetY - tiltY) * 0.05;
      const ry = spin + tiltY;
      const rx = -0.3 + tiltX;
      const [sy, cy, sx, cx] = [Math.sin(ry), Math.cos(ry), Math.sin(rx), Math.cos(rx)];

      ctx.clearRect(0, 0, w, h);

      // Subtle optical rim halo in dark mode
      if (variant === 'dark') {
        const grad = ctx.createRadialGradient(w / 2, h / 2, radius * 0.35, w / 2, h / 2, radius * 1.35);
        grad.addColorStop(0, 'rgba(0, 229, 212, 0.14)');
        grad.addColorStop(0.55, 'rgba(14, 147, 144, 0.07)');
        grad.addColorStop(1, 'rgba(0, 229, 212, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      points.forEach(([x, y, z, accent], i) => {
        const ringTilt = i >= ringStart ? 0.42 : 0;
        const y0 = y * Math.cos(ringTilt) - x * Math.sin(ringTilt);
        const x0 = x * Math.cos(ringTilt) + y * Math.sin(ringTilt);
        const x1 = x0 * cy - z * sy;
        const z1 = x0 * sy + z * cy;
        const y2 = y0 * cx - z1 * sx;
        const z2 = y0 * sx + z1 * cx;
        const depth = (z2 + 1.5) / 3;

        ctx.globalAlpha = accent
          ? 0.38 + depth * 0.62
          : variant === 'dark'
            ? 0.08 + depth * 0.48
            : 0.06 + depth * 0.45;
        ctx.fillStyle = accent ? accentColor : baseColor;
        ctx.beginPath();
        ctx.arc(
          w / 2 + x1 * radius,
          h / 2 + y2 * radius,
          (accent ? 1.7 : 0.75) + depth * 1.35,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    };

    const loop = () => {
      if (!reduceMotion) spin += 0.0022;
      draw();
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    const onPointer = (e: PointerEvent) => {
      targetY = (e.clientX / window.innerWidth - 0.5) * 0.85;
      targetX = (e.clientY / window.innerHeight - 0.5) * 0.45;
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    const ro = new ResizeObserver(resize);

    resize();
    ro.observe(canvas);
    io.observe(canvas);
    window.addEventListener('pointermove', onPointer);
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onPointer);
    };
  }, [variant]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
