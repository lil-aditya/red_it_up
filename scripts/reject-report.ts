import { addDays } from '../src/shared/calendar';
import { analyse, canLight, mulberry32, planFor } from '../src/shared/puzzle';

// Tallies why random boards fail the strict filters, per weekday.
for (let d = 0; d < 7; d++) {
  const date = addDays('2026-12-07', d);
  const plan = planFor(date);
  const rng = mulberry32(d + 1);
  const tally: Record<string, number> = {};
  for (let i = 0; i < 1500; i++) {
    const cells: string[] = [];
    const entries = Object.entries(plan.weights);
    const sum = entries.reduce((s, [, v]) => s + v, 0);
    for (let c = 0; c < plan.w * plan.h; c++) {
      if (rng() >= plan.density) { cells.push('.'); continue; }
      let r = rng() * sum; let k = 'o';
      for (const [kk, v] of entries) { r -= v; if (r < 0) { k = kk; break; } }
      cells.push(k);
    }
    const grid = cells.join('');
    const shape = { w: plan.w, h: plan.h, grid };
    const a = analyse(shape, plan.matches);
    const total = Array.from(grid).filter(canLight).length;
    const fail =
      total < plan.w * plan.h * 0.4 ? 'few' :
      a.par < total * 0.7 ? 'parLow' :
      a.parWithOneLess >= a.par ? 'matchUseless' :
      a.bestSingle > total * 0.55 ? 'singleBig' :
      plan.perfect && a.par !== total ? 'notPerfect' :
      plan.trap && a.greedy >= a.par ? 'noTrap' :
      a.parWays / a.combos > plan.maxParShare ? 'tooManyWays' : 'ok';
    tally[fail] = (tally[fail] ?? 0) + 1;
  }
  console.log(plan.dayName.padEnd(9), JSON.stringify(tally));
}
