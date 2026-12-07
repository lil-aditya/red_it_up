import { useEffect, useMemo, useRef, useState } from 'react';
import { showToast } from '@devvit/web/client';
import type { MeStats, Results, StrikeResponse } from '../../shared/api';
import { shortDate, weekdayName } from '../../shared/calendar';
import {
  canLight,
  emptyNight,
  nightOver,
  replay,
  strike,
  type Feature,
  type Night,
  type PublicPuzzle,
  type Spark,
} from '../../shared/puzzle';
import { LanternBoard, type Flight } from '../board/LanternBoard';
import { KIND_INFO, kindAt } from '../board/kinds';
import { strikeMatch } from '../lib/api';
import { load, save } from '../lib/storage';
import { sound } from '../lib/sound';
import { useFit } from './hooks';
import { MatchGlyph, SoundIcon } from './icons';
import { Button, Pips, Wordmark } from './ui';

const TICK_MS = 170;

type Props = {
  puzzle: PublicPuzzle;
  isToday: boolean;
  progress: number[];
  onDone: (results: Results, me: MeStats, saved: boolean) => void;
  onOutOfStep: () => void;
};

export const PlayView = ({ puzzle, isToday, progress, onDone, onOutOfStep }: Props) => {
  const [night, setNight] = useState<Night>(() => replay(puzzle, progress) ?? emptyNight());
  // What the board shows; trails `night` while a cascade animates.
  const [shownLit, setShownLit] = useState<ReadonlySet<number>>(() => night.lit);
  const [shownHalf, setShownHalf] = useState<ReadonlySet<number>>(() => new Set(night.warmed.keys()));
  const [flights, setFlights] = useState<Flight[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [animating, setAnimating] = useState(false);
  const [finished, setFinished] = useState<StrikeResponse | null>(null);
  const [muted, setMuted] = useState(sound.isMuted());
  const [highlight, setHighlight] = useState<{ feature: Feature | 'paper'; id: number } | null>(null);
  const [coachedBefore] = useState(() => load('wick:coached') === '1');
  const timers = useRef<number[]>([]);
  const [boxRef, size] = useFit((puzzle.w * 100 + 32) / (puzzle.h * 100 + 32), 64);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const matchesLeft = puzzle.matches - night.strikes.length;
  const over = nightOver(puzzle, night);

  const preview = useMemo(() => {
    if (selected === null || animating) return null;
    const out = strike(puzzle, night, selected);
    if (!out) return null;
    const lit = out.sparks.filter((s) => s.full).map((s) => s.cell);
    // a double wick can warm and then catch within the same cascade
    const half = [...new Set(out.sparks.filter((s) => !s.full && !lit.includes(s.cell)).map((s) => s.cell))];
    return { lit, half, gained: out.gained };
  }, [animating, night, puzzle, selected]);

  // First visit: point at the lantern in the middle of the biggest dark patch.
  const coachCell = useMemo(() => {
    if (coachedBefore || night.strikes.length > 0 || selected !== null) return null;
    const mid = Math.floor(puzzle.h / 2) * puzzle.w + Math.floor(puzzle.w / 2);
    let best = -1;
    let bestDist = Infinity;
    for (let c = 0; c < puzzle.w * puzzle.h; c++) {
      if (puzzle.grid.charAt(c) !== 'o') continue;
      const d = Math.abs((c % puzzle.w) - (mid % puzzle.w)) + Math.abs(Math.floor(c / puzzle.w) - Math.floor(mid / puzzle.w));
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best >= 0 ? best : null;
  }, [coachedBefore, night.strikes.length, puzzle, selected]);

  const animate = (sparks: Spark[], after: () => void) => {
    setAnimating(true);
    const lastTick = sparks.reduce((m, s) => Math.max(m, s.tick), 0);
    for (let tick = 0; tick <= lastTick; tick++) {
      const wave = sparks.filter((s) => s.tick === tick);
      const id = window.setTimeout(() => {
        setShownLit((prev) => {
          const next = new Set(prev);
          for (const s of wave) if (s.full) next.add(s.cell);
          return next;
        });
        setShownHalf((prev) => {
          const next = new Set(prev);
          for (const s of wave) if (s.full) next.delete(s.cell);
          else next.add(s.cell);
          return next;
        });
        setFlights(
          wave
            .filter((s) => s.from !== null)
            .map((s) => ({ from: s.from ?? s.cell, to: s.cell, id: `${tick}-${s.cell}-${s.from}` }))
        );
        if (tick === 0) sound.strike();
        else if (wave.some((s) => s.full)) sound.wave(tick - 1);
      }, tick * TICK_MS);
      timers.current.push(id);
    }
    const end = window.setTimeout(() => {
      setFlights([]);
      setAnimating(false);
      after();
    }, (lastTick + 1) * TICK_MS + 250);
    timers.current.push(end);
  };

  const strikeAt = (cell: number) => {
    const out = strike(puzzle, night, cell);
    if (!out) return;
    save('wick:coached', '1');
    setSelected(null);
    setNight(out.night);
    const request = strikeMatch([...out.night.strikes]).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Could not save your match';
      showToast(message);
      if (message.includes('another window')) onOutOfStep();
      return null;
    });
    animate(out.sparks, () => {
      if (!nightOver(puzzle, out.night)) return;
      void request.then((res) => {
        if (res?.done && res.results) setFinished(res);
        else onOutOfStep(); // the server didn't record the end of the night: reload its view
      });
    });
  };

  const onTap = (cell: number) => {
    if (animating || over) return;
    const tile = puzzle.grid.charAt(cell);
    if (tile === '.' || tile === '') {
      setSelected(null);
      return;
    }
    if (selected === cell && canLight(tile) && !night.lit.has(cell)) {
      strikeAt(cell);
      return;
    }
    sound.select();
    setSelected(cell);
  };

  const selectedKind = selected === null ? null : kindAt(puzzle, selected);
  const selectedLit = selected !== null && night.lit.has(selected);
  const kinds: (Feature | 'paper')[] = ['paper', ...puzzle.features];

  let hint: string;
  if (finished || over) hint = 'The festival is lit. Let’s see how everyone did.';
  else if (selected !== null && selectedKind === 'soaked') hint = KIND_INFO.soaked.rule;
  else if (selected !== null && selectedLit) hint = 'Already glowing. Pick a dark lantern.';
  else if (selected !== null && preview) hint = `Lights ${preview.gained} lantern${preview.gained === 1 ? '' : 's'}. Tap again to strike.`;
  else if (night.strikes.length === 0) hint = 'Tap a lantern to see how far its light would spread.';
  else hint = `${matchesLeft} match${matchesLeft === 1 ? '' : 'es'} left. Find another dark corner.`;

  return (
    <div className="wk-sky relative flex h-full flex-col overflow-hidden">
      <header className="flex items-start justify-between gap-3 px-4 pt-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <Wordmark size="sm" />
            <span className="font-display text-lg text-mist">#{puzzle.number}</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-sage">
            <span className="whitespace-nowrap">
              {weekdayName(puzzle.date).slice(0, 3)}, {shortDate(puzzle.date)} · {puzzle.dayName}
            </span>
            <Pips level={puzzle.level} />
            {!isToday && <span className="rounded-full bg-fern px-2 py-0.5 text-[11px] text-sage ring-1 ring-ivy">Archive</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="rounded-2xl bg-moss/90 px-3 py-1.5 text-right ring-1 ring-ivy" aria-live="polite">
            <div className="font-display text-xl leading-none tabular-nums text-cream">
              {shownLit.size}
              <span className="ml-1 text-sm text-mist">/ {puzzle.par}</span>
            </div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-mist">lit · par</div>
          </div>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full text-sage hover:bg-fern hover:text-cream"
            aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
            onClick={() => {
              sound.setMuted(!muted);
              setMuted(!muted);
            }}
          >
            <SoundIcon muted={muted} />
          </button>
        </div>
      </header>

      <main ref={boxRef} className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-3 py-1">
        <div className="flex h-9 items-center gap-2" aria-label={`${matchesLeft} of ${puzzle.matches} matches left`}>
          {Array.from({ length: puzzle.matches }, (_, i) => (
            <MatchGlyph key={i} used={i < night.strikes.length} size={18} />
          ))}
          <span className="ml-1 text-xs text-mist">
            {matchesLeft} of {puzzle.matches} matches
          </span>
        </div>
        {size.width > 0 && (
          <div style={{ width: size.width, height: size.height }}>
            <LanternBoard
              puzzle={puzzle}
              mode="play"
              lit={shownLit}
              half={shownHalf}
              selected={selected}
              preview={preview}
              flights={flights}
              struck={night.strikes}
              highlight={highlight}
              coach={coachCell}
              onTap={onTap}
              label={`Lantern festival, ${puzzle.w} by ${puzzle.h}. ${hint}`}
            />
          </div>
        )}
        <p className="min-h-5 text-center text-sm text-sage" aria-live="polite">
          {hint}
        </p>
      </main>

      <div className="px-3 pb-4">
        {selected !== null && selectedKind && !over ? (
          <div className="wk-rise mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-moss px-4 py-3 ring-1 ring-ivy">
            <div className="min-w-0 flex-1">
              <p className="font-display text-base text-cream">{KIND_INFO[selectedKind].name}</p>
              <p className="text-xs leading-snug text-sage">{KIND_INFO[selectedKind].rule}</p>
            </div>
            {preview && !selectedLit && (
              <Button onClick={() => strikeAt(selected)} disabled={animating} className="shrink-0">
                Strike · +{preview.gained}
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap justify-center gap-1.5">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setHighlight((h) => ({ feature: k, id: (h?.id ?? 0) + 1 }))}
                className="rounded-full bg-moss px-3 py-1.5 text-xs text-sage ring-1 ring-ivy hover:text-cream"
              >
                {KIND_INFO[k].name}
              </button>
            ))}
          </div>
        )}
      </div>

      {finished?.results && (
        <NightSheet
          lit={finished.results.mine.lit}
          par={puzzle.par}
          total={puzzle.total}
          onContinue={() => {
            if (finished.results) onDone(finished.results, finished.me, finished.saved);
          }}
        />
      )}
    </div>
  );
};

const NightSheet = ({ lit, par, total, onContinue }: { lit: number; par: number; total: number; onContinue: () => void }) => {
  const onPar = lit >= par;
  return (
    <div className="absolute inset-0 flex items-end justify-center bg-night/40 p-3" role="dialog" aria-modal="true" aria-labelledby="night-title">
      <div className="wk-rise w-full max-w-md rounded-3xl bg-moss p-5 shadow-2xl ring-1 ring-ivy">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mist">Out of matches</p>
        <h2 id="night-title" className="mt-1 font-display text-3xl text-cream">
          {onPar ? <span className="text-ember">Par.</span> : null} {lit} of {total} lit
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-sage">
          {onPar
            ? 'The brightest night possible. See where everyone else struck their matches.'
            : `The brightest night possible was ${par}. See where everyone else struck their matches.`}
        </p>
        <Button className="mt-4 w-full" onClick={onContinue}>
          See the festival
        </Button>
      </div>
    </div>
  );
};
