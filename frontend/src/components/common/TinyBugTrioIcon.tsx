interface TinyBugTrioIconProps {
  className?: string;
}

/**
 * Cute minimal 3-bug emblem representing Lumo (top, #F4C553),
 * Buggy (bottom-left, #7A9E7E), and Pip (bottom-right, #E06D53).
 */
export function TinyBugTrioIcon({ className = 'h-7 w-7' }: TinyBugTrioIconProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Top: Tiny Lumo (firefly with mini wings & antennae) */}
      <g className="origin-center transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105">
        <ellipse cx="12.2" cy="11.2" rx="2.6" ry="1.4" transform="rotate(-24 12.2 11.2)" fill="#FFF4CC" stroke="#4A3A2E" strokeWidth="1" />
        <ellipse cx="23.8" cy="11.2" rx="2.6" ry="1.4" transform="rotate(24 23.8 11.2)" fill="#FFF4CC" stroke="#4A3A2E" strokeWidth="1" />
        <path d="M16 6.8 L14.8 4.2 M20 6.8 L21.2 4.2" stroke="#4A3A2E" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="18" cy="10.8" r="4.5" fill="#F4C553" stroke="#4A3A2E" strokeWidth="1.25" />
        <circle cx="16.4" cy="10.6" r="0.8" fill="#3A2D24" />
        <circle cx="19.6" cy="10.6" r="0.8" fill="#3A2D24" />
        <path d="M17 12.3 Q18 13.2 19 12.3" stroke="#3A2D24" strokeWidth="1" strokeLinecap="round" fill="none" />
      </g>

      {/* Bottom-Left: Tiny Buggy (sage green bug with mini round glasses & antennae) */}
      <g className="origin-center transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:scale-105">
        <path d="M9.4 20.4 L8.1 17.8 M13.2 20.4 L14.4 17.8" stroke="#4A3A2E" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="11.3" cy="24.4" r="4.6" fill="#7A9E7E" stroke="#4A3A2E" strokeWidth="1.25" />
        {/* Tiny round glasses */}
        <circle cx="9.6" cy="24.2" r="1.55" fill="#EEF4EF" stroke="#3A2D24" strokeWidth="1" />
        <circle cx="13.0" cy="24.2" r="1.55" fill="#EEF4EF" stroke="#3A2D24" strokeWidth="1" />
        <line x1="11.15" y1="24.2" x2="11.45" y2="24.2" stroke="#3A2D24" strokeWidth="1" />
        <circle cx="9.6" cy="24.2" r="0.55" fill="#3A2D24" />
        <circle cx="13.0" cy="24.2" r="0.55" fill="#3A2D24" />
      </g>

      {/* Bottom-Right: Tiny Pip (coral ladybug with mini spots & antennae) */}
      <g className="origin-center transition-transform duration-200 group-hover:translate-x-0.5 group-hover:scale-105">
        <path d="M22.8 20.4 L21.6 17.8 M26.6 20.4 L27.9 17.8" stroke="#4A3A2E" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="24.7" cy="24.4" r="4.6" fill="#E06D53" stroke="#4A3A2E" strokeWidth="1.25" />
        {/* Ladybug top cap + cute smiling face */}
        <path d="M20.6 22.8 Q24.7 20.5 28.8 22.8" stroke="#4A3A2E" strokeWidth="1.1" fill="none" />
        <circle cx="22.9" cy="24.4" r="0.8" fill="#3A2D24" />
        <circle cx="26.5" cy="24.4" r="0.8" fill="#3A2D24" />
        <path d="M23.6 26.2 Q24.7 27.3 25.8 26.2" stroke="#3A2D24" strokeWidth="1.05" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}
