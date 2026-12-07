import { addDays, utcDate } from '../../shared/calendar';
import type { CrowdStats, LeaderEntry, MeStats, MyNight, Results } from '../../shared/api';
import {
  generatePuzzle,
  nightOver,
  replay,
  strikeKey,
  toPublic,
  validateNight,
  type Puzzle,
} from '../../shared/puzzle';

/**
 * The subset of the Devvit Redis client this game uses. Written as an
 * interface so the same logic can run against an in-memory store locally.
 */
export type Db = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, options?: { nx?: boolean; expiration?: Date }): Promise<string>;
  incrBy(key: string, value: number): Promise<number>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hSet(key: string, fieldValues: { [field: string]: string }): Promise<number>;
  hSetNX(key: string, field: string, value: string): Promise<number>;
  hIncrBy(key: string, field: string, value: number): Promise<number>;
  zAdd(key: string, ...members: { member: string; score: number }[]): Promise<number>;
  zRange(
    key: string,
    start: number | string,
    stop: number | string,
    options?: { by: 'score' | 'lex' | 'rank'; reverse?: boolean }
  ): Promise<{ member: string; score: number }[]>;
  zRank(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
};

/**
 * Who is playing. `key` is the userId, or a logged-out device id.
 * `guest` is the device id even when logged in, so a night started before
 * logging in can follow the player into their account.
 */
export type Identity = {
  key: string | null;
  userId: string | null;
  username: string | null;
  guest: string | null;
};

export type AvatarLookup = (username: string) => Promise<string | null>;

const LEADERS = 5;
const SECONDS_CAP = 99_999;
const LIT_CAP = 999;

export const keys = {
  puzzle: (date: string) => `wick:puzzle:v1:${date}`,
  postDate: (postId: string) => `post:${postId}:date`,
  postPin: (postId: string) => `post:${postId}:pin`,
  dailyPost: (date: string) => `daily:${date}:post`,
  dailyLock: (date: string) => `daily:${date}:lock`,
  progress: (date: string) => `d:${date}:progress`,
  players: (date: string) => `d:${date}:players`,
  count: (date: string) => `d:${date}:count`,
  parCount: (date: string) => `d:${date}:par`,
  histogram: (date: string) => `d:${date}:hist`,
  strikes: (date: string) => `d:${date}:strikes`,
  sets: (date: string) => `d:${date}:sets`,
  board: (date: string) => `d:${date}:lb`,
  starts: (date: string) => `d:${date}:start`,
  commented: (date: string) => `d:${date}:commented`,
  stats: (userId: string) => `u:${userId}:stats`,
  subscribed: (userId: string) => `u:${userId}:sub`,
  avatar: (name: string) => `avatar:${name}`,
};

type NightRecord = {
  lit: number;
  strikes: number[];
  seconds: number | null;
  at: number;
};

const num = (v: string | null | undefined): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const parseCells = (raw: string | undefined): number[] | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (Array.isArray(v) && v.every((c) => typeof c === 'number')) return v;
  } catch {
    // fall through
  }
  return null;
};

const parseRecord = (raw: string | undefined): NightRecord | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (
      typeof v === 'object' &&
      v !== null &&
      'lit' in v &&
      'strikes' in v &&
      typeof v.lit === 'number' &&
      Array.isArray(v.strikes)
    ) {
      const strikes = v.strikes.filter((c): c is number => typeof c === 'number');
      const seconds = 'seconds' in v && typeof v.seconds === 'number' ? v.seconds : null;
      const at = 'at' in v && typeof v.at === 'number' ? v.at : 0;
      return { lit: v.lit, strikes, seconds, at };
    }
  } catch {
    // fall through
  }
  return null;
};

const isPuzzle = (v: unknown): v is Puzzle =>
  typeof v === 'object' &&
  v !== null &&
  'grid' in v &&
  'solution' in v &&
  'matches' in v &&
  typeof v.grid === 'string' &&
  Array.isArray(v.solution);

export const loadPuzzle = async (db: Db, date: string): Promise<Puzzle> => {
  const cached = await db.get(keys.puzzle(date));
  if (cached) {
    try {
      const parsed: unknown = JSON.parse(cached);
      if (isPuzzle(parsed)) return parsed;
    } catch {
      // regenerate below
    }
  }
  const puzzle = generatePuzzle(date);
  await db.set(keys.puzzle(date), JSON.stringify(puzzle));
  return puzzle;
};

const leaderScore = (lit: number, seconds: number | null): number =>
  (LIT_CAP - lit) * 100_000 + (seconds ?? SECONDS_CAP);

export const readMe = async (db: Db, id: Identity, now = Date.now()): Promise<MeStats> => {
  if (!id.userId) {
    return { loggedIn: false, username: null, streak: 0, best: 0, played: 0, pars: 0 };
  }
  const s = await db.hGetAll(keys.stats(id.userId));
  const today = utcDate(new Date(now));
  const last = s['last'] ?? '';
  const alive = last === today || last === addDays(today, -1);
  return {
    loggedIn: true,
    username: id.username,
    streak: alive ? num(s['streak']) : 0,
    best: num(s['best']),
    played: num(s['played']),
    pars: num(s['pars']),
  };
};

const bumpStats = async (db: Db, userId: string, date: string, onPar: boolean, now: number) => {
  const k = keys.stats(userId);
  const s = await db.hGetAll(k);
  let streak = num(s['streak']);
  let best = num(s['best']);
  let last = s['last'] ?? '';
  const today = utcDate(new Date(now));
  // Only today's night keeps a streak alive; archive nights still count as played.
  if (date === today && last !== today) {
    streak = last === addDays(today, -1) ? streak + 1 : 1;
    last = today;
    best = Math.max(best, streak);
  }
  await db.hSet(k, {
    streak: String(streak),
    best: String(best),
    last,
    played: String(num(s['played']) + 1),
    pars: String(num(s['pars']) + (onPar ? 1 : 0)),
  });
};

export const markStart = async (db: Db, date: string, id: Identity, now = Date.now()) => {
  if (!id.key) return;
  await db.hSetNX(keys.starts(date), id.key, String(now));
};

const readLeaders = async (db: Db, date: string, avatarFor?: AvatarLookup): Promise<LeaderEntry[]> => {
  const rows = await db.zRange(keys.board(date), 0, LEADERS - 1, { by: 'rank' });
  return Promise.all(
    rows.map(async ({ member, score }) => {
      const lit = LIT_CAP - Math.floor(score / 100_000);
      const seconds = score % 100_000;
      let avatar: string | null = null;
      if (avatarFor) {
        try {
          avatar = await avatarFor(member);
        } catch {
          avatar = null;
        }
      }
      return { name: member, lit, seconds, avatar };
    })
  );
};

export const readCrowd = async (db: Db, date: string, avatarFor?: AvatarLookup): Promise<CrowdStats> => {
  const [players, parCount, histogram, strikes, leaders] = await Promise.all([
    db.get(keys.count(date)),
    db.get(keys.parCount(date)),
    db.hGetAll(keys.histogram(date)),
    db.hGetAll(keys.strikes(date)),
    readLeaders(db, date, avatarFor),
  ]);
  const toNums = (r: Record<string, string>) => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(r)) out[k] = num(v);
    return out;
  };
  return {
    players: num(players),
    parCount: num(parCount),
    histogram: toNums(histogram),
    strikes: toNums(strikes),
    leaders,
  };
};

export const readNight = async (db: Db, date: string, id: Identity): Promise<NightRecord | null> => {
  if (!id.key) return null;
  return parseRecord(await db.hGet(keys.players(date), id.key));
};

export const readProgress = async (db: Db, date: string, id: Identity): Promise<number[]> => {
  if (!id.key) return [];
  return parseCells(await db.hGet(keys.progress(date), id.key)) ?? [];
};

const buildMine = async (db: Db, date: string, id: Identity, record: NightRecord): Promise<MyNight> => {
  const [sameSet, rank, commented] = await Promise.all([
    db.hGet(keys.sets(date), strikeKey(record.strikes)),
    id.username ? db.zRank(keys.board(date), id.username) : Promise.resolve(undefined),
    id.key ? db.hGet(keys.commented(date), id.key) : Promise.resolve(undefined),
  ]);
  return {
    lit: record.lit,
    strikes: record.strikes,
    seconds: record.seconds,
    rank: rank === undefined ? null : rank + 1,
    twins: Math.max(0, num(sameSet) - 1),
    commented: Boolean(commented),
  };
};

export const readResults = async (
  db: Db,
  date: string,
  puzzle: Puzzle,
  id: Identity,
  avatarFor?: AvatarLookup
): Promise<Results | null> => {
  const record = await readNight(db, date, id);
  if (!record) return null;
  const [mine, crowd] = await Promise.all([buildMine(db, date, id, record), readCrowd(db, date, avatarFor)]);
  return { mine, crowd, solution: puzzle.solution };
};

const finishNight = async (
  db: Db,
  date: string,
  puzzle: Puzzle,
  id: Identity,
  record: NightRecord,
  now: number
): Promise<void> => {
  if (!id.key) return;
  const fresh = await db.hSetNX(keys.players(date), id.key, JSON.stringify(record));
  if (!fresh) return;
  const onPar = record.lit >= puzzle.par;
  const writes: Promise<unknown>[] = [
    db.incrBy(keys.count(date), 1),
    db.hIncrBy(keys.histogram(date), String(record.lit), 1),
    db.hIncrBy(keys.sets(date), strikeKey(record.strikes), 1),
    ...record.strikes.map((c) => db.hIncrBy(keys.strikes(date), String(c), 1)),
  ];
  if (onPar) writes.push(db.incrBy(keys.parCount(date), 1));
  if (id.username) {
    writes.push(db.zAdd(keys.board(date), { member: id.username, score: leaderScore(record.lit, record.seconds) }));
  }
  if (id.userId) writes.push(bumpStats(db, id.userId, date, onPar, now));
  await Promise.all(writes);
};

export type StrikeOutcome =
  | { ok: false; reason: string }
  | { ok: true; strikes: number[]; done: boolean; results: Results | null; me: MeStats; saved: boolean };

/**
 * Records the next strike. `strikes` is the whole night so far; it must
 * extend what the server already has by exactly one match.
 */
export const recordStrike = async (
  db: Db,
  date: string,
  puzzle: Puzzle,
  id: Identity,
  strikes: number[],
  avatarFor?: AvatarLookup,
  now = Date.now()
): Promise<StrikeOutcome> => {
  const pub = toPublic(puzzle);
  const check = validateNight(pub, strikes);
  if (!check.ok) return { ok: false, reason: check.reason };

  if (!id.key) {
    // Nothing to key the night on: play along, but don't count it.
    const night = replay(pub, strikes);
    const done = night !== null && nightOver(pub, night);
    const results: Results | null = done
      ? {
          mine: { lit: check.lit, strikes, seconds: null, rank: null, twins: 0, commented: false },
          crowd: await readCrowd(db, date, avatarFor),
          solution: puzzle.solution,
        }
      : null;
    return { ok: true, strikes, done, results, me: await readMe(db, id, now), saved: false };
  }

  if (await readNight(db, date, id)) {
    const results = await readResults(db, date, puzzle, id, avatarFor);
    return { ok: true, strikes: results?.mine.strikes ?? strikes, done: true, results, me: await readMe(db, id, now), saved: true };
  }

  const stored = await readProgress(db, date, id);
  const prefixMatches = stored.every((c, i) => strikes[i] === c);
  const extendsStored = prefixMatches && strikes.length === stored.length + 1;
  const repeated = prefixMatches && strikes.length === stored.length; // a retried request
  if (!extendsStored && !repeated) {
    // Out of step (another tab, say): the server's night wins.
    return { ok: false, reason: 'out-of-step' };
  }
  if (extendsStored) await db.hSet(keys.progress(date), { [id.key]: JSON.stringify(strikes) });

  const night = replay(pub, strikes);
  if (!night || !nightOver(pub, night)) {
    return { ok: true, strikes, done: false, results: null, me: await readMe(db, id, now), saved: true };
  }

  let seconds: number | null = null;
  const started = await db.hGet(keys.starts(date), id.key);
  if (started) seconds = Math.min(SECONDS_CAP, Math.max(1, Math.round((now - num(started)) / 1000)));
  await finishNight(db, date, puzzle, id, { lit: check.lit, strikes, seconds, at: now }, now);
  const results = await readResults(db, date, puzzle, id, avatarFor);
  return { ok: true, strikes, done: true, results, me: await readMe(db, id, now), saved: true };
};

/**
 * Logging in reloads the game. If this device already played (or started)
 * today's night as a guest, carry it over to the account.
 */
export const adoptGuestNight = async (
  db: Db,
  date: string,
  puzzle: Puzzle,
  id: Identity,
  now = Date.now()
): Promise<boolean> => {
  if (!id.userId || !id.guest || id.guest === id.key) return false;
  const [mine, mineProgress, guestRaw, guestProgress] = await Promise.all([
    db.hGet(keys.players(date), id.userId),
    db.hGet(keys.progress(date), id.userId),
    db.hGet(keys.players(date), id.guest),
    db.hGet(keys.progress(date), id.guest),
  ]);
  if (mine || mineProgress) return false;
  const record = parseRecord(guestRaw);
  if (guestRaw && record) {
    const moved = await db.hSetNX(keys.players(date), id.userId, guestRaw);
    if (!moved) return false;
    const writes: Promise<unknown>[] = [bumpStats(db, id.userId, date, record.lit >= puzzle.par, now)];
    if (id.username) {
      writes.push(db.zAdd(keys.board(date), { member: id.username, score: leaderScore(record.lit, record.seconds) }));
    }
    // The night was already counted in the crowd stats when it was played.
    await Promise.all(writes);
    return true;
  }
  if (guestProgress) {
    await db.hSetNX(keys.progress(date), id.userId, guestProgress);
    return true;
  }
  return false;
};

export const summary = async (
  db: Db,
  date: string,
  id: Identity
): Promise<{ players: number; parCount: number; myLit: number | null; inProgress: boolean }> => {
  const [players, parCount, record, progress] = await Promise.all([
    db.get(keys.count(date)),
    db.get(keys.parCount(date)),
    readNight(db, date, id),
    readProgress(db, date, id),
  ]);
  return {
    players: num(players),
    parCount: num(parCount),
    myLit: record?.lit ?? null,
    inProgress: !record && progress.length > 0,
  };
};

/** Spoiler-free result line for comments. */
export const scoreLine = (
  puzzle: Puzzle,
  night: { lit: number; seconds: number | null },
  streak: number
): string => {
  const verdict = night.lit >= puzzle.par ? 'par ✨' : `${puzzle.par - night.lit} short of par`;
  const parts = [
    `**Wick #${puzzle.number}** · ${puzzle.dayName}`,
    `${night.lit}/${puzzle.total} lanterns lit (${verdict})`,
    `${puzzle.matches} matches`,
  ];
  if (night.seconds !== null && night.seconds < SECONDS_CAP) {
    const m = Math.floor(night.seconds / 60);
    const s = String(night.seconds % 60).padStart(2, '0');
    parts.push(`⏱ ${m}:${s}`);
  }
  if (streak > 1) parts.push(`🔥 ${streak}-night streak`);
  return parts.join(' · ');
};

export const markCommented = async (db: Db, date: string, id: Identity, commentId: string) => {
  if (!id.key) return;
  await db.hSet(keys.commented(date), { [id.key]: commentId });
};
