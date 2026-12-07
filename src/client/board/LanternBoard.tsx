import { memo, useId, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { canLight, hashString, isLantern, tileAt, type Feature, type PublicPuzzle } from '../../shared/puzzle';
import { kindOf } from './kinds';

const C = 100; // one cell, in SVG units
const PAD = 16;

export type BoardMode = 'play' | 'preview' | 'results';
export type Layers = { crowd: boolean; mine: boolean; best: boolean };
export type Flight = { from: number; to: number; id: string };

type Props = {
  puzzle: PublicPuzzle;
  mode: BoardMode;
  label: string;
  lit?: ReadonlySet<number>;
  half?: ReadonlySet<number>;
  selected?: number | null;
  preview?: { lit: readonly number[]; half: readonly number[] } | null;
  flights?: readonly Flight[];
  struck?: readonly number[];
  crowd?: Record<string, number>;
  solution?: readonly number[];
  layers?: Layers;
  highlight?: { feature: Feature | 'paper'; id: number } | null;
  coach?: number | null;
  onTap?: (cell: number) => void;
  className?: string;
};

const center = (w: number, cell: number): [number, number] => [
  (cell % w) * C + C / 2,
  Math.floor(cell / w) * C + C / 2,
];

// --- lantern art, drawn in a 100×100 local box ------------------------------

type Look = 'dark' | 'half' | 'lit';

const Paper = ({ look }: { look: Look }) => (
  <g>
    <line x1={50} y1={4} x2={50} y2={20} stroke="#4b4366" strokeWidth={3} />
    <rect x={39} y={17} width={22} height={7} rx={2} fill={look === 'lit' ? '#a8552b' : '#3e3550'} />
    <ellipse
      cx={50}
      cy={51}
      rx={28}
      ry={29}
      fill={look === 'lit' ? '#ffbd62' : '#251f35'}
      stroke={look === 'lit' ? '#ff9838' : '#d79a63'}
      strokeWidth={4.5}
    />
    <g stroke={look === 'lit' ? '#e88a3a' : '#5c4a5c'} strokeWidth={2.5} fill="none">
      <path d="M24 42 Q50 36 76 42" />
      <path d="M22 54 Q50 48 78 54" />
      <path d="M25 66 Q50 60 75 66" />
    </g>
    {look === 'lit' && <ellipse cx={50} cy={50} rx={13} ry={15} fill="#fff1c4" opacity={0.9} />}
    <rect x={41} y={78} width={18} height={6} rx={2} fill={look === 'lit' ? '#a8552b' : '#3e3550'} />
  </g>
);

const Star = ({ look }: { look: Look }) => (
  <g>
    <path
      d="M50 50 L18 18 L50 36 L82 18 L64 50 L82 82 L50 64 L18 82 L36 50 L18 18 Z"
      fill={look === 'lit' ? '#ffe07a' : '#23213a'}
      stroke={look === 'lit' ? '#ffc23c' : '#e0bf62'}
      strokeWidth={4}
      strokeLinejoin="round"
    />
    <circle cx={50} cy={50} r={look === 'lit' ? 10 : 7} fill={look === 'lit' ? '#fffbe8' : '#3b3656'} />
  </g>
);

const Sky = ({ look }: { look: Look }) => (
  <g transform={look === 'lit' ? 'translate(0 -4)' : undefined}>
    <path d="M42 14 L50 6 L58 14" stroke={look === 'lit' ? '#ffd79a' : '#9a8cc4'} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path
      d="M26 22 L74 22 L64 78 L36 78 Z"
      fill={look === 'lit' ? '#ffcf8a' : '#262036'}
      stroke={look === 'lit' ? '#ffa94d' : '#e0a56b'}
      strokeWidth={4.5}
      strokeLinejoin="round"
    />
    <line x1={50} y1={24} x2={50} y2={76} stroke={look === 'lit' ? '#f0a050' : '#4d3f5c'} strokeWidth={2.5} />
    <ellipse cx={50} cy={84} rx={7} ry={5} fill={look === 'lit' ? '#fff0c0' : '#4d3f5c'} />
  </g>
);

const Double = ({ look }: { look: Look }) => {
  const body = look === 'lit' ? '#ffab7a' : look === 'half' ? '#6b2f38' : '#2a1d2c';
  return (
    <g>
      <line x1={50} y1={4} x2={50} y2={18} stroke="#4b4366" strokeWidth={3} />
      <rect x={30} y={16} width={40} height={68} rx={14} fill={body} stroke={look === 'dark' ? '#ec7a86' : '#ff7a6a'} strokeWidth={4.5} />
      <rect x={30} y={45} width={40} height={8} fill={look === 'lit' ? '#e26a4a' : '#4a2a38'} />
      {/* two wicks: each one glows as a flame arrives */}
      <Flame x={41} on={look !== 'dark'} />
      <Flame x={59} on={look === 'lit'} />
    </g>
  );
};

const Flame = ({ x, on }: { x: number; on: boolean }) => (
  <path
    d={`M${x} 40 q-6 -8 0 -16 q6 8 0 16 Z`}
    fill={on ? '#fff3c4' : 'none'}
    stroke={on ? '#ffd27a' : '#8a5a68'}
    strokeWidth={2.5}
  />
);

const Soaked = () => (
  <g>
    <line x1={50} y1={4} x2={50} y2={22} stroke="#3a4560" strokeWidth={3} />
    <path d="M26 34 Q50 20 74 34 Q80 60 66 76 Q50 84 34 76 Q20 60 26 34 Z" fill="#18213a" stroke="#4f6a8f" strokeWidth={4} />
    <path d="M30 48 Q50 42 70 48" stroke="#2c3b5a" strokeWidth={2.5} fill="none" />
    <path d="M42 86 q-4 6 0 9 q4 -3 0 -9 Z" fill="#6f93c7" />
    <path d="M58 90 q-3 5 0 7 q3 -2 0 -7 Z" fill="#6f93c7" />
  </g>
);

const lanternArt = (tile: string, look: Look): ReactNode => {
  switch (tile) {
    case 'o':
      return <Paper look={look} />;
    case 'x':
      return <Star look={look} />;
    case '^':
      return <Sky look={look} />;
    case 'd':
      return <Double look={look} />;
    case 'w':
      return <Soaked />;
    default:
      return null;
  }
};

const Water = memo(function Water({ puzzle }: { puzzle: PublicPuzzle }) {
  const salt = hashString(puzzle.date);
  const ripples: ReactNode[] = [];
  for (let cell = 0; cell < puzzle.w * puzzle.h; cell++) {
    if (isLantern(tileAt(puzzle.grid, cell))) continue;
    const seed = hashString(`${salt}:${cell}`);
    if (seed % 3 === 0) continue;
    const [x, y] = center(puzzle.w, cell);
    ripples.push(
      <path
        key={cell}
        d={`M${x - 16 + (seed % 10)} ${y + (seed % 20) - 6} q8 -5 16 0 t16 0`}
        stroke="#1f2a4a"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
    );
  }
  return <g>{ripples}</g>;
});

export const LanternBoard = ({
  puzzle,
  mode,
  label,
  lit = new Set(),
  half = new Set(),
  selected = null,
  preview = null,
  flights = [],
  struck = [],
  crowd,
  solution,
  layers = { crowd: true, mine: true, best: false },
  highlight,
  coach = null,
  onTap,
  className,
}: Props) => {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const { w, h } = puzzle;
  const width = w * C;
  const height = h * C;

  const cellAt = (e: ReactPointerEvent<SVGSVGElement>): number => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return -1;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const x = Math.floor(p.x / C);
    const y = Math.floor(p.y / C);
    if (x < 0 || y < 0 || x >= w || y >= h) return -1;
    return y * w + x;
  };

  const crowdMax = crowd ? Math.max(1, ...Object.values(crowd)) : 1;
  const previewLit = new Set(preview?.lit ?? []);
  const previewHalf = new Set(preview?.half ?? []);

  const lanterns: ReactNode[] = [];
  const glows: ReactNode[] = [];
  for (let cell = 0; cell < w * h; cell++) {
    const tile = tileAt(puzzle.grid, cell);
    if (!isLantern(tile)) continue;
    const [cx, cy] = center(w, cell);
    const look: Look = lit.has(cell) ? 'lit' : half.has(cell) ? 'half' : 'dark';
    if (look !== 'dark') {
      glows.push(
        <circle key={cell} cx={cx} cy={cy} r={look === 'lit' ? 120 : 60} fill={`url(#${uid}-glow)`} className="wk-glow" />
      );
    }
    const dim = mode === 'results' && look === 'dark' && canLight(tile);
    lanterns.push(
      <g key={cell} transform={`translate(${cx - C / 2} ${cy - C / 2})`} opacity={dim ? 0.45 : 1}>
        {/* the pop animation sets a CSS transform, so it must not sit on the positioned group */}
        <g className={look === 'lit' ? 'wk-lit' : undefined}>{lanternArt(tile, look)}</g>
      </g>
    );
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`${-PAD} ${-PAD} ${width + PAD * 2} ${height + PAD * 2}`}
      className={`wk-board wk-board-${mode} ${className ?? ''}`}
      role="img"
      aria-label={label}
      onPointerUp={
        mode === 'play'
          ? (e) => {
              const cell = cellAt(e);
              if (cell >= 0) onTap?.(cell);
            }
          : undefined
      }
    >
      <defs>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0" stopColor="#ffc46a" stopOpacity={0.55} />
          <stop offset="0.5" stopColor="#ff9a3c" stopOpacity={0.14} />
          <stop offset="1" stopColor="#ff9a3c" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${uid}-crowd`}>
          <stop offset="0" stopColor="#7de3ff" stopOpacity={0.7} />
          <stop offset="1" stopColor="#7de3ff" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${uid}-lake`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#101834" />
          <stop offset="1" stopColor="#0b1024" />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <rect x={-PAD} y={-PAD} width={width + PAD * 2} height={height + PAD * 2} rx={34} />
        </clipPath>
      </defs>

      <rect x={-PAD} y={-PAD} width={width + PAD * 2} height={height + PAD * 2} rx={34} fill={`url(#${uid}-lake)`} stroke="#252f55" strokeWidth={3} />

      <g clipPath={`url(#${uid}-clip)`}>
        <Water puzzle={puzzle} />
        <g style={{ mixBlendMode: 'screen' }}>{glows}</g>

        {mode === 'results' && layers.crowd && crowd && (
          <g className="wk-fade">
            {Object.entries(crowd).map(([key, n]) => {
              const [cx, cy] = center(w, Number(key));
              const t = Math.sqrt(n / crowdMax);
              return (
                <g key={key}>
                  <circle cx={cx} cy={cy} r={30 + 34 * t} fill={`url(#${uid}-crowd)`} />
                  <circle cx={cx} cy={cy} r={40} fill="none" stroke="#7de3ff" strokeWidth={3 + 7 * t} opacity={0.35 + 0.6 * t} />
                </g>
              );
            })}
          </g>
        )}

        {flights.map((f) => {
          const [x1, y1] = center(w, f.from);
          const [x2, y2] = center(w, f.to);
          return (
            <line key={f.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffd58a" strokeWidth={8} strokeLinecap="round" className="wk-flight" />
          );
        })}

        {preview &&
          [...previewLit, ...previewHalf].map((cell) => {
            const [cx, cy] = center(w, cell);
            return (
              <circle
                key={`p${cell}`}
                cx={cx}
                cy={cy}
                r={42}
                fill="#ffcf7a"
                fillOpacity={previewHalf.has(cell) ? 0.06 : 0.14}
                stroke="#ffcf7a"
                strokeWidth={4}
                strokeDasharray={previewHalf.has(cell) ? '6 10' : '14 8'}
                className="wk-preview"
              />
            );
          })}

        {lanterns}

        {(mode === 'play' || layers.mine) &&
          struck.map((cell) => {
            const [cx, cy] = center(w, cell);
            return (
              <g key={`s${cell}`} transform={`translate(${cx + 22} ${cy + 18})`}>
                <circle r={15} fill="#0b1024" stroke="#ffbf5a" strokeWidth={3} />
                <line x1={-5} y1={6} x2={4} y2={-5} stroke="#e9c79a" strokeWidth={4} strokeLinecap="round" />
                <circle cx={5} cy={-6} r={4.5} fill="#ff6a4a" />
              </g>
            );
          })}

        {mode === 'results' && layers.best &&
          (solution ?? []).map((cell) => {
            const [cx, cy] = center(w, cell);
            return <circle key={`b${cell}`} cx={cx} cy={cy} r={46} fill="none" stroke="#ffcf7a" strokeWidth={6} strokeDasharray="12 10" className="wk-march" />;
          })}

        {highlight &&
          Array.from(puzzle.grid).map((tile, cell) => {
            if (kindOf(tile) !== highlight.feature) return null;
            const [cx, cy] = center(w, cell);
            return <circle key={`h${highlight.id}-${cell}`} cx={cx} cy={cy} r={46} fill="none" stroke="#7de3ff" strokeWidth={6} className="wk-highlight" />;
          })}

        {selected !== null && (
          <circle cx={center(w, selected)[0]} cy={center(w, selected)[1]} r={47} fill="none" stroke="#f6efe2" strokeWidth={6} className="wk-selected" />
        )}

        {coach !== null && (
          <circle cx={center(w, coach)[0]} cy={center(w, coach)[1]} r={44} fill="none" stroke="#f6efe2" strokeWidth={5} className="wk-coach" pointerEvents="none" />
        )}
      </g>
    </svg>
  );
};
