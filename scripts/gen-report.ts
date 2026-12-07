import { addDays } from '../src/shared/calendar';
import { generatePuzzle, type GenStats } from '../src/shared/puzzle';

const days = Number(process.argv[2] ?? 14);
const from = process.argv[3] ?? '2026-12-07';
const show = process.argv.includes('--show');
const stages = [0, 0, 0];
let worst = 0;
for (let i = 0; i < days; i++) {
  const date = addDays(from, i);
  const stats: GenStats = { stage: -1, tries: 0 };
  const t0 = performance.now();
  const p = generatePuzzle(date, stats);
  const ms = performance.now() - t0;
  worst = Math.max(worst, ms);
  stages[stats.stage] = (stages[stats.stage] ?? 0) + 1;
  const a = stats.analysis;
  console.log(
    `${date} ${p.dayName.padEnd(8)} ${p.w}x${p.h} k=${p.matches} total=${p.total} par=${p.par} greedy=${a?.greedy} single=${a?.bestSingle} k-1=${a?.parWithOneLess} ways=${a?.parWays}/${a?.combos} stage=${stats.stage} tries=${stats.tries} ${ms.toFixed(0)}ms`
  );
  if (show) {
    for (let y = 0; y < p.h; y++) {
      console.log('    ' + p.grid.slice(y * p.w, y * p.w + p.w).split('').map((c, x) => (p.solution.includes(y * p.w + x) ? c.toUpperCase() === c ? `[${c}]` : `[${c}]` : ` ${c} `)).join(''));
    }
  }
}
console.log('stages', stages, 'worst ms', worst.toFixed(0));
