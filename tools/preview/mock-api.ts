import type { IncomingMessage, ServerResponse } from 'node:http';
import { addDays, utcDate } from '../../src/shared/calendar';
import { planFor, toPublic } from '../../src/shared/puzzle';
import {
  keys,
  loadPuzzle,
  markCommented,
  markStart,
  readMe,
  readNight,
  readProgress,
  readResults,
  recordStrike,
  scoreLine,
  summary,
  type Identity,
} from '../../src/server/core/game';
import { memoryDb } from './memory-db';
import { simulateNight } from './simulate';

const db = memoryDb();
const seeded = new Set<string>();
const NAMES = ['moth_and_flame', 'quietember', 'lanternkeeper', 'paperboat', 'owl_at_noon', 'heronstep', 'driftwood_ann', 'wickwright', 'puddlejumper', 'nightjar88', 'tealight_tom', 'wanderwisp'];

const body = (req: IncomingMessage): Promise<Record<string, unknown>> =>
  new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch {
        resolve({});
      }
    });
  });

const send = (res: ServerResponse, status: number, data: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
};

export const handle = async (req: IncomingMessage, res: ServerResponse) => {
  const page = new URL(req.headers.referer ?? 'http://localhost/');
  const q = page.searchParams;
  const date = q.get('date') ?? utcDate();
  const id: Identity = q.has('anon')
    ? { key: 'loid:preview', userId: null, username: null, guest: 'loid:preview' }
    : (() => {
        const name = q.get('user') ?? 'lantern_lee';
        return { key: `t2_${name}`, userId: `t2_${name}`, username: name, guest: 'loid:preview' };
      })();
  const puzzle = await loadPuzzle(db, date);

  const crowd = Number(q.get('crowd') ?? 0);
  if (crowd > 0 && !seeded.has(`${date}:${crowd}`)) {
    seeded.add(`${date}:${crowd}`);
    const now = Date.now();
    for (let i = 0; i < crowd; i++) {
      const strikes = simulateNight(puzzle, 1000 + i);
      const name = `${NAMES[i % NAMES.length]}${i >= NAMES.length ? i : ''}`;
      const sim: Identity = { key: `t2_sim${i}`, userId: `t2_sim${i}`, username: name, guest: null };
      await markStart(db, date, sim, now - (40 + ((i * 7919) % 400)) * 1000);
      for (let k = 1; k <= strikes.length; k++) await recordStrike(db, date, puzzle, sim, strikes.slice(0, k), undefined, now);
    }
  }

  const finish = q.get('finish');
  if (finish && !(await readNight(db, date, id))) {
    await markStart(db, date, id, Date.now() - 97_000);
    const strikes = finish === 'par' ? [...puzzle.solution] : simulateNight(puzzle, 4242);
    for (let k = 1; k <= strikes.length; k++) await recordStrike(db, date, puzzle, id, strikes.slice(0, k));
  }

  const url = req.url ?? '';
  if (url.startsWith('/api/debug-solution')) {
    return send(res, 200, { solution: puzzle.solution, w: puzzle.w, h: puzzle.h, grid: puzzle.grid, matches: puzzle.matches, par: puzzle.par });
  }
  if (url.startsWith('/api/summary')) {
    const [s, me] = await Promise.all([summary(db, date, id), readMe(db, id)]);
    return send(res, 200, { type: 'summary', puzzle: toPublic(puzzle), isToday: date === utcDate(), ...s, me });
  }
  if (url.startsWith('/api/game')) {
    const results = await readResults(db, date, puzzle, id);
    if (!results) await markStart(db, date, id);
    const progress = results ? [] : await readProgress(db, date, id);
    return send(res, 200, {
      type: 'game',
      puzzle: toPublic(puzzle),
      isToday: date === utcDate(),
      nextDayName: planFor(addDays(utcDate(), 1)).dayName,
      me: await readMe(db, id),
      subreddit: 'WickNightly',
      subscribed: Boolean(id.userId && (await db.get(keys.subscribed(id.userId)))),
      progress,
      results,
    });
  }
  if (url.startsWith('/api/strike')) {
    const b = await body(req);
    const strikes = Array.isArray(b['strikes']) ? b['strikes'].map(Number) : [];
    const out = await recordStrike(db, date, puzzle, id, strikes);
    if (!out.ok) return send(res, 400, { status: 'error', message: out.reason });
    return send(res, 200, { type: 'strike', strikes: out.strikes, done: out.done, results: out.results, me: out.me, saved: out.saved });
  }
  if (url.startsWith('/api/comment')) {
    const night = await readNight(db, date, id);
    if (!night) return send(res, 400, { status: 'error', message: 'Finish the night first' });
    const me = await readMe(db, id);
    console.log('[comment]', scoreLine(puzzle, night, me.streak));
    await markCommented(db, date, id, 't1_preview');
    return send(res, 200, { type: 'comment', ok: true });
  }
  if (url.startsWith('/api/subscribe')) {
    if (id.userId) await db.set(keys.subscribed(id.userId), '1');
    return send(res, 200, { type: 'subscribe', ok: true });
  }
  send(res, 404, { status: 'error', message: 'not found' });
};
