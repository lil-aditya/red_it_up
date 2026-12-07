import { puzzleNumber, weekdayIndex } from './calendar';

/*
 * Wick board model.
 *
 * Lanterns float on a w×h grid, stored row-major in a string:
 *   .  open water (no lantern)
 *   o  paper lantern   lit → passes its flame to the 4 lanterns beside it
 *   x  star lantern    lit → passes its flame to the 4 diagonal lanterns
 *   ^  sky lantern     lit → rises, lighting every lantern above it in its column
 *   d  double wick     needs flame from two different lanterns (or a match),
 *                      then behaves like a paper lantern
 *   w  soaked lantern  never lights
 *
 * Each day you get a few matches. A match lights any unlit lantern and the
 * flame spreads. The score is how many lanterns are lit when the matches run
 * out; par is the best score possible.
 */

export type Feature = 'star' | 'sky' | 'double' | 'soaked';

export type PublicPuzzle = {
  date: string;
  number: number;
  w: number;
  h: number;
  grid: string;
  matches: number;
  /** Most lanterns that can be lit with today's matches. */
  par: number;
  /** Lanterns that can catch at all (excludes soaked ones). */
  total: number;
  level: number;
  dayName: string;
  features: Feature[];
};

export type Puzzle = PublicPuzzle & { solution: number[] };

export const tileAt = (grid: string, cell: number): string => grid.charAt(cell);
export const isLantern = (tile: string): boolean => tile !== '.' && tile !== '';
export const canLight = (tile: string): boolean =>
  tile === 'o' || tile === 'x' || tile === '^' || tile === 'd';

type Shape = { w: number; h: number; grid: string };

const ORTHO = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
const DIAG = [
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const;

/** Lanterns that `cell` passes its flame to once it is lit. */
export const targetsOf = (p: Shape, cell: number): number[] => {
  const tile = tileAt(p.grid, cell);
  const x = cell % p.w;
  const y = Math.floor(cell / p.w);
  const out: number[] = [];
  const add = (cx: number, cy: number) => {
    if (cx < 0 || cy < 0 || cx >= p.w || cy >= p.h) return;
    const c = cy * p.w + cx;
    if (isLantern(tileAt(p.grid, c))) out.push(c);
  };
  if (tile === 'o' || tile === 'd') for (const [dx, dy] of ORTHO) add(x + dx, y + dy);
  else if (tile === 'x') for (const [dx, dy] of DIAG) add(x + dx, y + dy);
  else if (tile === '^') for (let cy = y - 1; cy >= 0; cy--) add(x, cy);
  return out;
};

const flamesNeeded = (tile: string): number => (tile === 'd' ? 2 : 1);

// ---------------------------------------------------------------------------
// The night: lit lanterns plus partial flames on double wicks.

export type Night = {
  lit: ReadonlySet<number>;
  /** Double wick → lanterns that have already passed it a flame. */
  warmed: ReadonlyMap<number, ReadonlySet<number>>;
  strikes: readonly number[];
};

export const emptyNight = (): Night => ({ lit: new Set(), warmed: new Map(), strikes: [] });

/** One moment of the cascade, for animation. `full` is false for a half-lit double wick. */
export type Spark = { cell: number; tick: number; from: number | null; full: boolean };

export type StrikeOutcome = { night: Night; sparks: Spark[]; gained: number };

/** Strikes a match on `cell`. Returns null if the strike is not allowed. */
export const strike = (p: Shape, night: Night, cell: number): StrikeOutcome | null => {
  if (cell < 0 || cell >= p.w * p.h) return null;
  if (!canLight(tileAt(p.grid, cell)) || night.lit.has(cell)) return null;
  const lit = new Set(night.lit);
  const warmed = new Map<number, Set<number>>();
  for (const [k, v] of night.warmed) warmed.set(k, new Set(v));
  const sparks: Spark[] = [{ cell, tick: 0, from: null, full: true }];
  lit.add(cell);
  warmed.delete(cell);
  let frontier = [cell];
  for (let tick = 1; frontier.length > 0; tick++) {
    const next: number[] = [];
    for (const src of frontier) {
      for (const t of targetsOf(p, src)) {
        const tile = tileAt(p.grid, t);
        if (lit.has(t) || !canLight(tile)) continue;
        if (flamesNeeded(tile) === 2) {
          const sources = warmed.get(t) ?? new Set<number>();
          if (sources.has(src)) continue;
          sources.add(src);
          warmed.set(t, sources);
          if (sources.size < 2) {
            sparks.push({ cell: t, tick, from: src, full: false });
            continue;
          }
          warmed.delete(t);
        }
        lit.add(t);
        next.push(t);
        sparks.push({ cell: t, tick, from: src, full: true });
      }
    }
    frontier = next;
  }
  return {
    night: { lit, warmed, strikes: [...night.strikes, cell] },
    sparks,
    gained: lit.size - night.lit.size,
  };
};

/** Replays a list of strikes; null if any strike is illegal. */
export const replay = (p: Shape, strikes: readonly number[]): Night | null => {
  let night = emptyNight();
  for (const cell of strikes) {
    const out = strike(p, night, cell);
    if (!out) return null;
    night = out.night;
  }
  return night;
};

export type Validation = { ok: true; lit: number } | { ok: false; reason: string };

/** Checks a partial or complete night. */
export const validateNight = (p: PublicPuzzle, strikes: readonly number[]): Validation => {
  if (strikes.length < 1 || strikes.length > p.matches) return { ok: false, reason: 'matches' };
  if (!strikes.every((c) => Number.isInteger(c))) return { ok: false, reason: 'cells' };
  const night = replay(p, strikes);
  if (!night) return { ok: false, reason: 'strike' };
  return { ok: true, lit: night.lit.size };
};

/** A night is over when the matches run out or nothing is left to light. */
export const nightOver = (p: PublicPuzzle, night: Night): boolean =>
  night.strikes.length >= p.matches || night.lit.size >= p.total;

export const strikeKey = (strikes: readonly number[]): string =>
  [...strikes]
    .sort((a, b) => a - b)
    .map((c) => c.toString(36))
    .join('.');

export const toPublic = (puzzle: Puzzle): PublicPuzzle => {
  const { solution: _solution, ...rest } = puzzle;
  return rest;
};

// ---------------------------------------------------------------------------
// Seeded randomness

export const hashString = (s: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

export type Rng = () => number;

export const mulberry32 = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// ---------------------------------------------------------------------------
// Solver: brute force over every set of strikes (boards are small).

type Graph = { n: number; targets: number[][]; need: Int8Array; lightable: number[] };

const buildGraph = (p: Shape): Graph => {
  const n = p.w * p.h;
  const targets: number[][] = [];
  const need = new Int8Array(n);
  const lightable: number[] = [];
  for (let c = 0; c < n; c++) {
    const tile = tileAt(p.grid, c);
    targets.push(canLight(tile) ? targetsOf(p, c) : []);
    need[c] = canLight(tile) ? flamesNeeded(tile) : 0;
    if (canLight(tile)) lightable.push(c);
  }
  return { n, targets, need, lightable };
};

/** Size of the final lit set for a set of strikes (order never matters). */
const closure = (g: Graph, strikes: readonly number[], count: Int8Array, queue: Int32Array): number => {
  count.fill(0);
  let head = 0;
  let tail = 0;
  for (const s of strikes) {
    if (count[s] === -1) continue;
    count[s] = -1;
    queue[tail++] = s;
  }
  while (head < tail) {
    const src = queue[head++] ?? 0;
    for (const t of g.targets[src] ?? []) {
      const c = count[t] ?? 0;
      if (c === -1 || (g.need[t] ?? 0) === 0) continue;
      const nc = c + 1;
      if (nc >= (g.need[t] ?? 1)) {
        count[t] = -1;
        queue[tail++] = t;
      } else {
        count[t] = nc;
      }
    }
  }
  return tail;
};

export type Analysis = {
  par: number;
  solution: number[];
  /** How many different strike sets reach par. */
  parWays: number;
  combos: number;
  /** Always taking the strike that lights the most right now. */
  greedy: number;
  bestSingle: number;
  parWithOneLess: number;
};

const forEachCombo = (items: readonly number[], k: number, fn: (combo: number[]) => void) => {
  const combo: number[] = [];
  const rec = (start: number) => {
    if (combo.length === k) {
      fn(combo);
      return;
    }
    for (let i = start; i <= items.length - (k - combo.length); i++) {
      combo.push(items[i] ?? 0);
      rec(i + 1);
      combo.pop();
    }
  };
  rec(0);
};

export const analyse = (p: Shape, matches: number): Analysis => {
  const g = buildGraph(p);
  const count = new Int8Array(g.n);
  const queue = new Int32Array(g.n);
  const k = Math.min(matches, g.lightable.length);
  let par = 0;
  let solution: number[] = [];
  let parWays = 0;
  let combos = 0;
  forEachCombo(g.lightable, k, (combo) => {
    combos++;
    const lit = closure(g, combo, count, queue);
    if (lit > par) {
      par = lit;
      solution = [...combo];
      parWays = 1;
    } else if (lit === par) {
      parWays++;
    }
  });
  let parWithOneLess = 0;
  if (k > 1) {
    forEachCombo(g.lightable, k - 1, (combo) => {
      parWithOneLess = Math.max(parWithOneLess, closure(g, combo, count, queue));
    });
  }
  let bestSingle = 0;
  for (const c of g.lightable) bestSingle = Math.max(bestSingle, closure(g, [c], count, queue));
  const picked: number[] = [];
  let greedy = 0;
  for (let i = 0; i < k; i++) {
    let bestCell = -1;
    let bestLit = -1;
    for (const c of g.lightable) {
      if (picked.includes(c)) continue;
      const lit = closure(g, [...picked, c], count, queue);
      if (lit > bestLit) {
        bestLit = lit;
        bestCell = c;
      }
    }
    if (bestCell < 0) break;
    picked.push(bestCell);
    greedy = bestLit;
  }
  return { par, solution, parWays, combos, greedy, bestSingle, parWithOneLess };
};

// ---------------------------------------------------------------------------
// Daily generator

type Weights = { o: number; x: number; '^': number; d: number; w: number };

type DayPlan = {
  dayName: string;
  level: number;
  w: number;
  h: number;
  matches: number;
  density: number;
  weights: Weights;
  /** Par must light every lantern (a "perfect night"). */
  perfect: boolean;
  /** The greedy plan must fall short of par. */
  trap: boolean;
  /** At most this share of strike sets may reach par. */
  maxParShare: number;
};

// Monday is gentle; new lantern kinds join through the week.
const WEEK: readonly DayPlan[] = [
  { dayName: 'Glimmer', level: 1, w: 6, h: 7, matches: 2, density: 0.52, weights: { o: 8, x: 2, '^': 0, d: 0, w: 0 }, perfect: true, trap: false, maxParShare: 0.08 },
  { dayName: 'Flicker', level: 2, w: 6, h: 8, matches: 2, density: 0.52, weights: { o: 7, x: 2.5, '^': 0, d: 0, w: 1 }, perfect: false, trap: true, maxParShare: 0.05 },
  { dayName: 'Glow', level: 2, w: 7, h: 8, matches: 2, density: 0.5, weights: { o: 7, x: 2, '^': 1.4, d: 0, w: 1 }, perfect: false, trap: true, maxParShare: 0.04 },
  { dayName: 'Flare', level: 3, w: 7, h: 8, matches: 2, density: 0.52, weights: { o: 7, x: 2, '^': 1, d: 1.6, w: 1 }, perfect: false, trap: true, maxParShare: 0.03 },
  { dayName: 'Blaze', level: 4, w: 7, h: 9, matches: 3, density: 0.52, weights: { o: 7, x: 2, '^': 1.2, d: 1.6, w: 1 }, perfect: false, trap: true, maxParShare: 0.01 },
  { dayName: 'Beacon', level: 5, w: 7, h: 9, matches: 3, density: 0.54, weights: { o: 6, x: 2.4, '^': 1.4, d: 2, w: 1 }, perfect: false, trap: true, maxParShare: 0.006 },
  { dayName: 'Festival', level: 5, w: 8, h: 9, matches: 3, density: 0.54, weights: { o: 6, x: 2.4, '^': 1.4, d: 2.2, w: 1.2 }, perfect: false, trap: true, maxParShare: 0.004 },
];

const MONDAY: DayPlan = WEEK[0] ?? {
  dayName: 'Glimmer', level: 1, w: 6, h: 7, matches: 2, density: 0.6, weights: { o: 8, x: 2, '^': 0, d: 0, w: 0 }, perfect: true, trap: false, maxParShare: 0.08,
};

export const planFor = (date: string): DayPlan => WEEK[weekdayIndex(date)] ?? MONDAY;

const pickKind = (rng: Rng, weights: Weights): string => {
  const entries = Object.entries(weights);
  const sum = entries.reduce((s, [, v]) => s + v, 0);
  let r = rng() * sum;
  for (const [k, v] of entries) {
    r -= v;
    if (r < 0) return k;
  }
  return 'o';
};

const featuresOf = (grid: string): Feature[] => {
  const out: Feature[] = [];
  if (grid.includes('x')) out.push('star');
  if (grid.includes('^')) out.push('sky');
  if (grid.includes('d')) out.push('double');
  if (grid.includes('w')) out.push('soaked');
  return out;
};

const buildGrid = (plan: DayPlan, rng: Rng): string => {
  const cells: string[] = [];
  for (let i = 0; i < plan.w * plan.h; i++) {
    cells.push(rng() < plan.density ? pickKind(rng, plan.weights) : '.');
  }
  return cells.join('');
};

/** strictness: 2 = every filter, 1 = drop the trap and uniqueness filters, 0 = basics only. */
const isGood = (plan: DayPlan, p: Shape, a: Analysis, strictness: number): boolean => {
  const total = Array.from(p.grid).filter(canLight).length;
  if (total < plan.w * plan.h * 0.4) return false;
  if (a.par < total * 0.7) return false;
  if (a.parWithOneLess >= a.par) return false; // every match must matter
  if (a.bestSingle > total * 0.55) return false; // no single strike lights most of it
  if (strictness === 0) return true;
  if (plan.perfect && a.par !== total) return false;
  const kinds = featuresOf(p.grid);
  if (plan.weights['^'] > 0 && !kinds.includes('sky')) return false;
  if (plan.weights.d > 0 && !kinds.includes('double')) return false;
  if (strictness === 1) return true;
  if (plan.trap && a.greedy >= a.par) return false;
  if (a.parWays / a.combos > plan.maxParShare) return false;
  return true;
};

export type GenStats = { stage: number; tries: number; analysis?: Analysis };

export const generatePuzzle = (date: string, stats?: GenStats): Puzzle => {
  const plan = planFor(date);
  const rng = mulberry32(hashString(`wick:v1:${date}`));
  const stages = [
    { strictness: 2, tries: 5000 },
    { strictness: 1, tries: 4000 },
    { strictness: 0, tries: 4000 },
  ];
  for (const [stageIndex, stage] of stages.entries()) {
    for (let t = 0; t < stage.tries; t++) {
      const shape = { w: plan.w, h: plan.h, grid: buildGrid(plan, rng) };
      const a = analyse(shape, plan.matches);
      if (!isGood(plan, shape, a, stage.strictness)) continue;
      if (stats) {
        stats.stage = stageIndex;
        stats.tries = t + 1;
        stats.analysis = a;
      }
      return {
        date,
        number: puzzleNumber(date),
        ...shape,
        matches: plan.matches,
        par: a.par,
        total: Array.from(shape.grid).filter(canLight).length,
        level: plan.level,
        dayName: plan.dayName,
        features: featuresOf(shape.grid),
        solution: a.solution,
      };
    }
  }
  // Unreachable in practice (covered by tests): two little rafts of lanterns.
  const grid = 'oo..oo' + 'oo..oo' + '......' + 'ooo...' + 'o.o...' + 'ooo...';
  const fallback = { w: 6, h: 6, grid };
  const a = analyse(fallback, 2);
  return {
    date,
    number: puzzleNumber(date),
    ...fallback,
    matches: 2,
    par: a.par,
    total: Array.from(grid).filter(canLight).length,
    level: 1,
    dayName: 'Glimmer',
    features: [],
    solution: a.solution,
  };
};
