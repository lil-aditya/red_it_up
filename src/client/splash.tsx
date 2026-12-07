import './index.css';

import { StrictMode, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { context, requestExpandedMode } from '@devvit/web/client';
import type { SummaryResponse } from '../shared/api';
import { isDateString, longDate, utcDate } from '../shared/calendar';
import { canLight } from '../shared/puzzle';
import { LanternBoard } from './board/LanternBoard';
import { FlameIcon } from './game/icons';
import { Pips, Wordmark } from './game/ui';
import { fetchSummary } from './lib/api';
import { plural } from './lib/format';

const FLOATERS = [
  { left: '7%', top: '82%', delay: '0s' },
  { left: '18%', top: '60%', delay: '3.1s' },
  { left: '84%', top: '76%', delay: '1.4s' },
  { left: '92%', top: '48%', delay: '5.2s' },
  { left: '56%', top: '92%', delay: '7s' },
];

const fromPostData = () => {
  const data = context.postData;
  const rawDate = data?.['date'];
  const rawNumber = data?.['number'];
  const rawDay = data?.['dayName'];
  const rawLevel = data?.['level'];
  const rawMatches = data?.['matches'];
  return {
    date: isDateString(rawDate) ? rawDate : utcDate(),
    number: typeof rawNumber === 'number' ? rawNumber : null,
    dayName: typeof rawDay === 'string' ? rawDay : null,
    level: typeof rawLevel === 'number' ? rawLevel : null,
    matches: typeof rawMatches === 'number' ? rawMatches : null,
  };
};

export const Splash = () => {
  const initial = fromPostData();
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => {
      fetchSummary()
        .then((s) => {
          if (!alive) return;
          setSummary(s);
          setFailed(false);
        })
        .catch(() => {
          if (alive) setFailed(true);
        });
    };
    load();
    // Coming back from the expanded game: refresh the counts.
    window.addEventListener('focus', load);
    return () => {
      alive = false;
      window.removeEventListener('focus', load);
    };
  }, []);

  const puzzle = summary?.puzzle;
  const number = puzzle?.number ?? initial.number;
  const dayName = puzzle?.dayName ?? initial.dayName;
  const level = puzzle?.level ?? initial.level;
  const matches = puzzle?.matches ?? initial.matches;
  const date = puzzle?.date ?? initial.date;
  const done = summary?.myLit !== null && summary?.myLit !== undefined;
  const streak = summary?.me.streak ?? 0;

  // A few lanterns already glowing makes the feed card feel alive.
  const teaser = useMemo(() => {
    if (!puzzle) return new Set<number>();
    const cells: number[] = [];
    for (let c = 0; c < puzzle.grid.length; c++) if (canLight(puzzle.grid.charAt(c))) cells.push(c);
    return new Set(cells.filter((_, i) => i % 7 === 3));
  }, [puzzle]);

  const open = (e: MouseEvent<HTMLButtonElement>) => {
    requestExpandedMode(e.nativeEvent, 'game', { title: `Wick${number ? ` #${number}` : ''}` });
  };

  let crowdLine = 'Be the first to light tonight’s festival.';
  if (summary && summary.players > 0) {
    crowdLine = `${plural(summary.players, 'player')} · ${summary.parCount.toLocaleString()} found par`;
  } else if (failed) {
    crowdLine = 'Tap to light tonight’s festival.';
  }

  const cta = done ? 'See the festival' : summary?.inProgress ? 'Finish your night' : 'Strike a match';

  return (
    <div className="wk-sky relative h-full overflow-hidden">
      {FLOATERS.map((f, i) => (
        <span key={i} className="wk-float" style={{ left: f.left, top: f.top, animationDelay: f.delay }} />
      ))}

      <div className="relative flex h-full flex-col items-center justify-center gap-4 px-5 py-4 text-center sm:flex-row sm:gap-10 sm:text-left">
        <div
          className="h-[min(42vh,220px)] shrink-0 sm:h-[min(78vh,340px)] [@media(max-height:430px)]:hidden"
          style={{ aspectRatio: puzzle ? `${puzzle.w * 100 + 32} / ${puzzle.h * 100 + 32}` : '732 / 932' }}
        >
          {puzzle ? (
            <LanternBoard puzzle={puzzle} mode="preview" lit={teaser} label="Preview of tonight’s lanterns" />
          ) : (
            <div className="wk-skeleton h-full w-full rounded-3xl" />
          )}
        </div>

        <div className="flex max-w-xs flex-col items-center gap-2.5 sm:items-start">
          <span className="[@media(max-height:430px)]:hidden">
            <Wordmark size="lg" />
          </span>
          <span className="hidden [@media(max-height:430px)]:inline">
            <Wordmark size="md" />
          </span>
          <p className="text-sm leading-snug text-sage">
            A few matches, a lake of lanterns. Strike where the light will travel furthest.
          </p>
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-mist sm:justify-start">
            <span>
              {number !== null && <span className="font-semibold text-cream">#{number} · </span>}
              {longDate(date)}
              {dayName && ` · ${dayName}`}
              {matches !== null && ` · ${matches} matches`}
            </span>
            {level !== null && <Pips level={level} />}
          </p>

          <button
            type="button"
            onClick={open}
            className="mt-1 inline-flex min-h-12 items-center gap-2 rounded-full bg-ember px-7 text-base font-semibold text-night shadow-[0_8px_30px_-8px_rgba(255,191,90,0.8)] transition-colors hover:bg-[#ffcc78] active:bg-ember-deep"
          >
            {cta}
            <span aria-hidden>→</span>
          </button>

          <p className="text-xs text-sage" aria-live="polite">
            {done && summary ? (
              <>
                You lit <span className="font-semibold text-cream">{summary.myLit}</span> (par {summary.puzzle.par}) · {crowdLine}
              </>
            ) : (
              crowdLine
            )}
          </p>
          {streak > 0 && (
            <p className="flex items-center gap-1.5 rounded-full bg-moss/80 px-3 py-1 text-xs text-cream ring-1 ring-ivy">
              <FlameIcon className="h-3.5 w-3.5 text-ember" /> {streak}-night streak
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
