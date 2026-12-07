import { useMemo, useState, type ReactNode } from 'react';
import { navigateTo, showLoginPrompt, showToast } from '@devvit/web/client';
import type { MeStats, Results } from '../../shared/api';
import { msUntilNextDay, shortDate, weekdayName } from '../../shared/calendar';
import { replay, type PublicPuzzle } from '../../shared/puzzle';
import { LanternBoard, type Layers } from '../board/LanternBoard';
import { postComment, subscribe } from '../lib/api';
import { clock, countdown, plural } from '../lib/format';
import { useFit, useNow } from './hooks';
import { CheckIcon, ClockIcon, CommentIcon, FlameIcon, MedalIcon, PlusIcon } from './icons';
import { Button, Pips, Wordmark } from './ui';

type Props = {
  puzzle: PublicPuzzle;
  results: Results;
  me: MeStats;
  isToday: boolean;
  nextDayName: string;
  subreddit: string;
  subscribed: boolean;
  justFinished: boolean;
  onCommented: () => void;
  onSubscribed: () => void;
};

export const ResultsView = ({
  puzzle,
  results,
  me,
  isToday,
  nextDayName,
  subreddit,
  subscribed,
  justFinished,
  onCommented,
  onSubscribed,
}: Props) => {
  const { mine, crowd, solution } = results;
  const [layers, setLayers] = useState<Layers>({ crowd: true, mine: true, best: false });
  const [boxRef, size] = useFit((puzzle.w * 100 + 32) / (puzzle.h * 100 + 32));
  const night = useMemo(() => replay(puzzle, mine.strikes), [mine.strikes, puzzle]);
  const short = puzzle.par - mine.lit;
  const others = Math.max(0, crowd.players - 1);

  const toggle = (key: keyof Layers) => setLayers((l) => ({ ...l, [key]: !l[key] }));

  return (
    <div className="wk-sky flex h-full flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <section className="flex shrink-0 flex-col px-3 pt-3 md:h-full md:w-1/2 md:shrink md:pb-3">
        <header className="flex items-baseline justify-between px-1">
          <div className="flex items-baseline gap-2">
            <Wordmark size="sm" />
            <span className="font-display text-lg text-mist">#{puzzle.number}</span>
          </div>
          <span className="flex items-center gap-2 text-xs text-sage">
            {weekdayName(puzzle.date)}, {shortDate(puzzle.date)} <Pips level={puzzle.level} />
          </span>
        </header>
        <div ref={boxRef} className="relative mt-2 flex h-[min(58vh,470px)] items-center justify-center md:h-auto md:min-h-0 md:flex-1">
          {size.width > 0 && (
            <div style={{ width: size.width, height: size.height }}>
              <LanternBoard
                puzzle={puzzle}
                mode="results"
                lit={night?.lit ?? new Set<number>()}
                half={new Set(night?.warmed.keys() ?? [])}
                struck={mine.strikes}
                crowd={crowd.strikes}
                solution={solution}
                layers={layers}
                label={`Where ${plural(crowd.players, 'player')} struck their matches`}
              />
            </div>
          )}
        </div>
        <div className="mt-2 flex justify-center gap-1.5" role="group" aria-label="What to show">
          <LayerChip on={layers.crowd} onClick={() => toggle('crowd')} swatch="bg-firefly">
            Everyone
          </LayerChip>
          <LayerChip on={layers.mine} onClick={() => toggle('mine')} swatch="bg-[#ff6a4a]">
            Your matches
          </LayerChip>
          <LayerChip on={layers.best} onClick={() => toggle('best')} swatch="bg-ember">
            Best
          </LayerChip>
        </div>
      </section>

      <section className="flex flex-col gap-4 px-4 pt-4 pb-6 md:h-full md:w-1/2 md:overflow-y-auto md:pt-5">
        <div className={justFinished ? 'wk-rise' : ''}>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-mist">Your night</p>
          <div className="mt-1 flex items-end gap-3">
            <span className="font-display text-6xl leading-none text-cream tabular-nums">{mine.lit}</span>
            <span className="pb-1.5 text-sm text-sage">of {puzzle.total} lit</span>
            <span
              className={`mb-1.5 ml-auto rounded-full px-3 py-1 text-sm font-semibold ${
                short <= 0 ? 'bg-ember text-night' : 'bg-fern text-rose ring-1 ring-ivy'
              }`}
            >
              {short <= 0 ? 'Par' : `${short} short of par`}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-sage">
            {short <= 0
              ? 'The brightest night possible. Nicely struck.'
              : short <= 2
                ? `So close. The best night lit ${puzzle.par}. Tap “Best” to see where to strike.`
                : `The best night lit ${puzzle.par}. Tap “Best” to see where to strike.`}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Stat icon={<MedalIcon />} label="Rank" value={mine.rank ? `#${mine.rank}` : '—'} sub={`of ${crowd.players.toLocaleString()}`} />
          <Stat icon={<ClockIcon />} label="Time" value={clock(mine.seconds)} sub="to finish" />
          <Stat icon={<FlameIcon />} label="Streak" value={me.loggedIn ? String(me.streak) : '—'} sub={me.loggedIn ? `best ${me.best}` : 'log in'} />
        </div>

        <p className="rounded-2xl bg-moss/80 px-4 py-3 text-sm leading-relaxed text-cream ring-1 ring-ivy">
          {others === 0
            ? 'You’re the first to light tonight’s festival. Your matches start the map.'
            : mine.twins > 0
              ? `${plural(mine.twins, 'other player')} struck exactly the same lanterns.`
              : `Nobody else struck your combination. Of ${plural(crowd.players, 'player')}, yours is one of a kind.`}
        </p>

        <Histogram histogram={crowd.histogram} par={puzzle.par} mine={mine.lit} />

        {crowd.leaders.length > 0 && <Leaders leaders={crowd.leaders} par={puzzle.par} me={me.username} />}

        <Actions
          me={me}
          commented={mine.commented}
          subreddit={subreddit}
          subscribed={subscribed}
          onCommented={onCommented}
          onSubscribed={onSubscribed}
        />

        <NextNight isToday={isToday} nextDayName={nextDayName} subreddit={subreddit} />
      </section>
    </div>
  );
};

const LayerChip = ({ on, onClick, swatch, children }: { on: boolean; onClick: () => void; swatch: string; children: string }) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={onClick}
    className={`flex min-h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold ring-1 transition-colors ${
      on ? 'bg-fern text-cream ring-ivy' : 'bg-transparent text-mist ring-fern'
    }`}
  >
    <span className={`h-2 w-2 rounded-full ${swatch} ${on ? '' : 'opacity-30'}`} />
    {children}
  </button>
);

const Stat = ({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub: string }) => (
  <div className="rounded-2xl bg-moss/80 px-3 py-2.5 ring-1 ring-ivy">
    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-mist">
      <span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>
      {label}
    </div>
    <div className="mt-1 font-display text-2xl leading-none tabular-nums text-cream">{value}</div>
    <div className="mt-1 text-[11px] text-mist">{sub}</div>
  </div>
);

const BUCKETS = ['Par', '−1', '−2', '−3', '−4', '−5…'];

const Histogram = ({ histogram, par, mine }: { histogram: Record<string, number>; par: number; mine: number }) => {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const [lit, n] of Object.entries(histogram)) {
    const b = Math.min(5, Math.max(0, par - Number(lit)));
    counts[b] = (counts[b] ?? 0) + n;
  }
  const max = Math.max(1, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  const myBucket = Math.min(5, Math.max(0, par - mine));
  return (
    <figure className="rounded-2xl bg-moss/80 px-4 pt-3 pb-2 ring-1 ring-ivy">
      <figcaption className="flex items-baseline justify-between text-[11px] font-semibold uppercase tracking-wider text-mist">
        <span>How tonight went</span>
        <span className="normal-case tracking-normal">{plural(total, 'player')}</span>
      </figcaption>
      <div className="mt-3 flex h-24 items-end gap-2" role="list">
        {counts.map((n, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1" role="listitem" aria-label={`${BUCKETS[i]}: ${n}`}>
            <span className={`text-[11px] tabular-nums ${i === myBucket ? 'text-ember' : 'text-mist'}`}>{n}</span>
            <div
              className={`w-full rounded-t-md ${i === myBucket ? 'bg-ember' : i === 0 ? 'bg-firefly/60' : 'bg-ivy'}`}
              style={{ height: `${Math.max(4, (n / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2">
        {BUCKETS.map((b, i) => (
          <span key={b} className={`flex-1 text-center text-[11px] ${i === myBucket ? 'font-semibold text-ember' : 'text-mist'}`}>
            {b}
          </span>
        ))}
      </div>
    </figure>
  );
};

const Leaders = ({ leaders, par, me }: { leaders: Results['crowd']['leaders']; par: number; me: string | null }) => (
  <div className="rounded-2xl bg-moss/80 px-4 py-3 ring-1 ring-ivy">
    <p className="text-[11px] font-semibold uppercase tracking-wider text-mist">Tonight’s brightest</p>
    <ol className="mt-2 flex flex-col gap-1.5">
      {leaders.map((l, i) => (
        <li key={l.name} className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${l.name === me ? 'bg-fern ring-1 ring-ember/40' : ''}`}>
          <span className="w-4 text-right font-display text-sm text-mist tabular-nums">{i + 1}</span>
          <Avatar name={l.name} url={l.avatar} />
          <span className="min-w-0 flex-1 truncate text-sm text-cream">u/{l.name}</span>
          <span className={`text-xs tabular-nums ${l.lit >= par ? 'text-ember' : 'text-sage'}`}>{l.lit} lit</span>
          <span className="w-10 text-right text-xs text-mist tabular-nums">{clock(l.seconds)}</span>
        </li>
      ))}
    </ol>
  </div>
);

const Avatar = ({ name, url }: { name: string; url: string | null }) => {
  const [broken, setBroken] = useState(false);
  if (url && !broken) {
    return <img src={url} alt="" className="h-7 w-7 rounded-full bg-fern object-cover" onError={() => setBroken(true)} />;
  }
  return (
    <span className="grid h-7 w-7 place-items-center rounded-full bg-ivy text-xs font-semibold text-cream" aria-hidden>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
};

const Actions = ({
  me,
  commented,
  subreddit,
  subscribed,
  onCommented,
  onSubscribed,
}: {
  me: MeStats;
  commented: boolean;
  subreddit: string;
  subscribed: boolean;
  onCommented: () => void;
  onSubscribed: () => void;
}) => {
  const [composing, setComposing] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'comment' | 'join' | null>(null);

  if (!me.loggedIn) {
    return (
      <div className="rounded-2xl bg-fern px-4 py-4 ring-1 ring-ivy">
        <p className="font-display text-lg text-cream">Keep your streak going</p>
        <p className="mt-1 text-sm text-sage">Log in to save tonight’s result, build a nightly streak and join the leaderboard.</p>
        <Button className="mt-3 w-full" onClick={() => showLoginPrompt()}>
          Log in to save your night
        </Button>
      </div>
    );
  }

  const sendComment = async () => {
    setBusy('comment');
    try {
      await postComment(note);
      showToast({ text: 'Added to the lantern log', appearance: 'success' });
      setComposing(false);
      onCommented();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not post your comment');
    } finally {
      setBusy(null);
    }
  };

  const join = async () => {
    setBusy('join');
    try {
      await subscribe();
      showToast({ text: `Joined r/${subreddit}`, appearance: 'success' });
      onSubscribed();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not join right now');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {composing ? (
        <div className="wk-rise rounded-2xl bg-moss px-4 py-3 ring-1 ring-ivy">
          <label htmlFor="note" className="text-[11px] font-semibold uppercase tracking-wider text-mist">
            Add a note (optional)
          </label>
          <textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 500))}
            rows={2}
            placeholder="How did tonight go? Hide strategy in >!spoilers!<"
            className="mt-1.5 w-full resize-none rounded-xl bg-night/70 px-3 py-2 text-sm text-cream placeholder:text-mist ring-1 ring-ivy outline-none focus:ring-ember"
          />
          <p className="mt-1 text-[11px] leading-snug text-mist">
            Posts from u/{me.username} with your score (not where you struck).{' '}
            {note.trim() ? 'With a note it becomes its own comment.' : 'Without a note it goes under the pinned lantern log.'}
          </p>
          <div className="mt-2 flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setComposing(false)} disabled={busy !== null}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={() => void sendComment()} disabled={busy !== null}>
              {busy === 'comment' ? 'Posting…' : 'Post comment'}
            </Button>
          </div>
        </div>
      ) : commented ? (
        <p className="flex items-center justify-center gap-2 rounded-full bg-fern py-2.5 text-sm text-sage ring-1 ring-ivy">
          <CheckIcon className="text-ember" /> Your night is in the lantern log
        </p>
      ) : (
        <Button onClick={() => setComposing(true)}>
          <CommentIcon /> Comment my result
        </Button>
      )}
      {subreddit &&
        (subscribed ? (
          <p className="flex items-center justify-center gap-2 py-1 text-sm text-mist">
            <CheckIcon /> You’re in r/{subreddit}
          </p>
        ) : (
          <Button variant="secondary" onClick={() => void join()} disabled={busy !== null}>
            <PlusIcon /> {busy === 'join' ? 'Joining…' : `Join r/${subreddit}`}
          </Button>
        ))}
    </div>
  );
};

const NextNight = ({ isToday, nextDayName, subreddit }: { isToday: boolean; nextDayName: string; subreddit: string }) => {
  const now = useNow(1000);
  if (!isToday) {
    return (
      <div className="text-center text-sm text-sage">
        This night is from the archive.{' '}
        {subreddit && (
          <button
            type="button"
            className="font-semibold text-ember underline-offset-2 hover:underline"
            onClick={() => navigateTo(`https://www.reddit.com/r/${subreddit}`)}
          >
            Find tonight’s in r/{subreddit}
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="text-center">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-mist">Next festival in</p>
      <p className="font-display text-3xl tabular-nums text-cream">{countdown(msUntilNextDay(now))}</p>
      <p className="mt-0.5 text-xs text-sage">New lanterns every day. Tomorrow’s night is a {nextDayName.toLowerCase()}.</p>
    </div>
  );
};
