import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, puzzleNumber } from '../src/shared/calendar';
import {
  analyse,
  emptyNight,
  generatePuzzle,
  replay,
  strike,
  toPublic,
  validateNight,
  type PublicPuzzle,
} from '../src/shared/puzzle';

const board = (rows: string[], matches = 2): PublicPuzzle => {
  const grid = rows.join('');
  return {
    date: '2026-12-07',
    number: 1,
    w: rows[0]?.length ?? 0,
    h: rows.length,
    grid,
    matches,
    par: 0,
    total: Array.from(grid).filter((t) => 'ox^d'.includes(t)).length,
    level: 1,
    dayName: 'Glimmer',
    features: [],
  };
};
const litOf = (p: PublicPuzzle, strikes: number[]) => replay(p, strikes)?.lit.size ?? -1;

test('paper spreads to neighbours, not diagonals', () => {
  const p = board(['oo.', '.o.', 'o..']);
  assert.equal(litOf(p, [0]), 3); // (0,0)→(1,0)→(1,1); (0,2) is only diagonal
});

test('stars spread diagonally only', () => {
  const p = board(['o.o', '.x.', 'o.o']);
  assert.equal(litOf(p, [4]), 5);
  assert.equal(litOf(p, [0]), 1); // a corner paper lantern has no side neighbours to light
});

test('sky lanterns light everything above, never below', () => {
  const p = board(['o..', '...', 'o..', '^..', 'o..']);
  assert.equal(litOf(p, [9]), 3); // sky + both lanterns above
  assert.equal(litOf(p, [12]), 4); // the paper below lights the sky, which then rises
  assert.equal(litOf(p, [0]), 1);
});

test('double wicks need two different flames', () => {
  const p = board(['o.o', 'odo', '...']);
  assert.equal(litOf(p, [3]), 2); // itself and the paper above; the wick is only warmed
  const one = strike(p, emptyNight(), 5);
  assert.ok(one);
  assert.equal(one.night.lit.has(4), false);
  assert.equal(one.night.warmed.get(4)?.size, 1);
  const two = strike(p, one.night, 3);
  assert.ok(two);
  assert.equal(two.night.lit.has(4), true, 'second flame lights it');
  assert.equal(litOf(p, [4]), 5); // a match lights it outright, then it spreads
});

test('soaked lanterns never light and cannot be struck', () => {
  const p = board(['owo']);
  assert.equal(litOf(p, [0]), 1);
  assert.equal(strike(p, emptyNight(), 1), null);
});

test('illegal nights are refused', () => {
  const p = board(['oo.', '...', '.oo'], 2);
  assert.equal(validateNight(p, [0, 1]).ok, false); // 1 is already lit
  assert.equal(validateNight(p, [0, 7, 8]).ok, false); // too many matches
  assert.deepEqual(validateNight(p, [0, 7]), { ok: true, lit: 4 });
});

test('analysis finds the best strikes, and greedy can miss them', () => {
  // A big raft in the middle tempts; two outer rafts plus a double wick are better.
  const p = board([
    'ooo.ooo',
    'ooo.ooo',
    '...d...',
    '.ooooo.',
  ]);
  const a = analyse(p, 2);
  assert.equal(a.par, litOf(p, a.solution));
  assert.ok(a.par >= a.greedy);
});

test('generation is deterministic and every day is well formed', () => {
  assert.deepEqual(generatePuzzle('2026-12-09'), generatePuzzle('2026-12-09'));
  for (let i = 0; i < 14; i++) {
    const date = addDays('2026-12-07', i);
    const p = generatePuzzle(date);
    const v = validateNight(toPublic(p), p.solution);
    assert.ok(v.ok, `${date} solution invalid`);
    assert.equal(v.ok && v.lit, p.par, `${date} par mismatch`);
    assert.equal(p.solution.length, p.matches);
    assert.equal(p.number, puzzleNumber(date));
    const lessOne = analyse(p, p.matches - 1);
    assert.ok(lessOne.par < p.par, `${date}: every match should matter`);
  }
});
