import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../src/shared/calendar';
import {
  adoptGuestNight,
  keys,
  loadPuzzle,
  markStart,
  readMe,
  readProgress,
  readResults,
  recordStrike,
  type Identity,
} from '../src/server/core/game';
import { memoryDb } from '../tools/preview/memory-db';

const DAY = '2026-12-08';
const noon = (date: string) => Date.parse(`${date}T12:00:00Z`);
const user = (n: number, name = `player${n}`): Identity => ({ key: `t2_${n}`, userId: `t2_${n}`, username: name, guest: `loid:${n}` });

const playAll = async (db: ReturnType<typeof memoryDb>, date: string, id: Identity, strikes: number[], now: number) => {
  const p = await loadPuzzle(db, date);
  let last;
  for (let k = 1; k <= strikes.length; k++) last = await recordStrike(db, date, p, id, strikes.slice(0, k), undefined, now);
  return last;
};

test('strikes are saved one at a time and the night ends with the last match', async () => {
  const db = memoryDb();
  const p = await loadPuzzle(db, DAY);
  const me = user(1);
  const first = await recordStrike(db, DAY, p, me, p.solution.slice(0, 1), undefined, noon(DAY));
  assert.ok(first.ok && !first.done);
  assert.deepEqual(await readProgress(db, DAY, me), p.solution.slice(0, 1));
  // a retried request is harmless
  const retry = await recordStrike(db, DAY, p, me, p.solution.slice(0, 1), undefined, noon(DAY));
  assert.ok(retry.ok && !retry.done);
  // skipping ahead or rewriting history is refused
  const rewrite = await recordStrike(db, DAY, p, me, [p.solution[1] ?? 0, p.solution[0] ?? 0], undefined, noon(DAY));
  assert.equal(rewrite.ok, false);
  const last = await playAll(db, DAY, me, p.solution, noon(DAY));
  assert.ok(last?.ok && last.done && last.results);
  assert.equal(last.results.mine.lit, p.par);
  assert.equal(await db.get(keys.count(DAY)), '1');
  assert.equal(await db.get(keys.parCount(DAY)), '1');
});

test('crowd stats: twins, ranks and timing', async () => {
  const db = memoryDb();
  const p = await loadPuzzle(db, DAY);
  const t = noon(DAY);
  await markStart(db, DAY, user(1), t - 90_000);
  await markStart(db, DAY, user(2), t - 30_000);
  await playAll(db, DAY, user(1), p.solution, t);
  await playAll(db, DAY, user(2), [...p.solution].reverse(), t); // same set, other order
  const r = await readResults(db, DAY, p, user(1));
  assert.ok(r);
  assert.equal(r.mine.twins, 1);
  assert.equal(r.mine.seconds, 90);
  assert.equal(r.mine.rank, 2);
  assert.equal(r.crowd.leaders[0]?.name, 'player2');
  for (const c of p.solution) assert.equal(r.crowd.strikes[String(c)], 2);
});

test('streaks follow consecutive nights and ignore archive nights', async () => {
  const db = memoryDb();
  const me = user(7);
  for (let i = 0; i < 3; i++) {
    const date = addDays(DAY, i);
    const p = await loadPuzzle(db, date);
    await playAll(db, date, me, p.solution, noon(date));
  }
  const day3 = addDays(DAY, 2);
  assert.equal((await readMe(db, me, noon(day3))).streak, 3);
  const old = addDays(DAY, -5);
  const op = await loadPuzzle(db, old);
  await playAll(db, old, me, op.solution, noon(day3));
  const stats = await readMe(db, me, noon(day3));
  assert.equal(stats.streak, 3);
  assert.equal(stats.played, 4);
  assert.equal((await readMe(db, me, noon(addDays(DAY, 4)))).streak, 0);
});

test('a guest night (finished or half-played) follows the player into their account', async () => {
  const db = memoryDb();
  const p = await loadPuzzle(db, DAY);
  const guest: Identity = { key: 'loid:abc', userId: null, username: null, guest: 'loid:abc' };
  await playAll(db, DAY, guest, p.solution, noon(DAY));
  const account: Identity = { key: 't2_new', userId: 't2_new', username: 'newcomer', guest: 'loid:abc' };
  assert.equal(await adoptGuestNight(db, DAY, p, account, noon(DAY)), true);
  assert.equal(await adoptGuestNight(db, DAY, p, account, noon(DAY)), false);
  assert.equal((await readResults(db, DAY, p, account))?.mine.rank, 1);
  assert.equal(await db.get(keys.count(DAY)), '1');

  const halfGuest: Identity = { key: 'loid:xyz', userId: null, username: null, guest: 'loid:xyz' };
  await recordStrike(db, DAY, p, halfGuest, p.solution.slice(0, 1), undefined, noon(DAY));
  const second: Identity = { key: 't2_two', userId: 't2_two', username: 'second', guest: 'loid:xyz' };
  assert.equal(await adoptGuestNight(db, DAY, p, second, noon(DAY)), true);
  assert.deepEqual(await readProgress(db, DAY, second), p.solution.slice(0, 1));
});
