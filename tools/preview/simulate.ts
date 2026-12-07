import { mulberry32, nightOver, strike, emptyNight, canLight, type Puzzle, toPublic } from '../../src/shared/puzzle';

/** A plausible night: some players find the best strikes, most pick big-looking patches. */
export const simulateNight = (p: Puzzle, seed: number): number[] => {
  const rng = mulberry32(seed);
  if (rng() < 0.22) return [...p.solution];
  const pub = toPublic(p);
  const lightable: number[] = [];
  for (let c = 0; c < p.grid.length; c++) if (canLight(p.grid.charAt(c))) lightable.push(c);
  let night = emptyNight();
  while (!nightOver(pub, night)) {
    // usually the strike that looks best right now, sometimes a hunch
    const options = lightable
      .filter((c) => !night.lit.has(c))
      .map((c) => ({ c, gain: strike(p, night, c)?.gained ?? 0 }))
      .sort((a, b) => b.gain - a.gain);
    const pick = rng() < 0.6 ? options[0] : options[Math.floor(rng() * Math.min(options.length, 8))];
    if (!pick) break;
    const out = strike(p, night, pick.c);
    if (!out) break;
    night = out.night;
  }
  return [...night.strikes];
};
