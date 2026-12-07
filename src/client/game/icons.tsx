import type { SVGProps } from 'react';

const base = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

type IconProps = SVGProps<SVGSVGElement>;

export const UndoIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

export const RestartIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const SoundIcon = ({ muted, ...p }: IconProps & { muted: boolean }) => (
  <svg {...base} {...p}>
    <path d="M11 5 6 9H3v6h3l5 4z" />
    {muted ? (
      <path d="m22 9-6 6M16 9l6 6" />
    ) : (
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    )}
  </svg>
);

export const FlameIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M12 22c4 0 7-2.7 7-7 0-3.5-2.2-5.6-3.6-7.6-.4 1.6-1.3 2.8-2.4 3.3.3-3.3-1-6.3-3.6-8.7.1 3.4-1.7 5.4-3.3 7.4C4.9 11.1 5 12.6 5 15c0 4.3 3 7 7 7Z" />
  </svg>
);

export const ClockIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const MedalIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="15" r="6" />
    <path d="M8.5 10.2 5 3h4l3 6M15.5 10.2 19 3h-4l-3 6" />
  </svg>
);

export const CommentIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.2-4.4A8 8 0 1 1 21 12Z" />
  </svg>
);

export const PlusIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const CheckIcon = (p: IconProps) => (
  <svg {...base} {...p}>
    <path d="m5 12 5 5 9-10" />
  </svg>
);

export const MatchGlyph = ({ used, size = 22 }: { used: boolean; size?: number }) => (
  <svg width={size} height={size * 1.6} viewBox="0 0 20 32" aria-hidden>
    <rect x="8" y="9" width="4" height="21" rx="1.5" fill={used ? '#3d3446' : '#e9c79a'} />
    {used ? (
      <path d="M10 10 q-3 -3 -1 -6 q3 2 1 6 Z" fill="#2a2433" stroke="#5a4d63" strokeWidth="1" />
    ) : (
      <ellipse cx="10" cy="7" rx="4" ry="5" fill="#ff5a3c" />
    )}
  </svg>
);
