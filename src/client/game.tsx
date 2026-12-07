import './index.css';

import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { showToast } from '@devvit/web/client';
import type { GameResponse } from '../shared/api';
import { fetchGame } from './lib/api';
import { PlayView } from './game/PlayView';
import { ResultsView } from './game/ResultsView';
import { Button, Wordmark } from './game/ui';

export const App = () => {
  const [game, setGame] = useState<GameResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [justFinished, setJustFinished] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchGame()
      .then((g) => {
        if (alive) setGame(g);
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : 'Could not load tonight’s lanterns');
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setError(null);
    setGame(null);
    setAttempt((n) => n + 1);
  }, []);

  if (error) {
    return (
      <div className="wk-sky flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <Wordmark />
        <p className="text-sage">{error}</p>
        <Button onClick={reload}>Try again</Button>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="wk-sky flex h-full flex-col items-center justify-center gap-5" aria-busy="true">
        <Wordmark size="lg" />
        <div className="wk-skeleton h-72 w-56 rounded-3xl" />
        <p className="text-sm text-mist">Hanging the lanterns…</p>
      </div>
    );
  }

  if (game.results) {
    const results = game.results;
    return (
      <ResultsView
        puzzle={game.puzzle}
        results={results}
        me={game.me}
        isToday={game.isToday}
        nextDayName={game.nextDayName}
        subreddit={game.subreddit}
        subscribed={game.subscribed}
        justFinished={justFinished}
        onCommented={() => setGame({ ...game, results: { ...results, mine: { ...results.mine, commented: true } } })}
        onSubscribed={() => setGame({ ...game, subscribed: true })}
      />
    );
  }

  return (
    <PlayView
      key={attempt}
      puzzle={game.puzzle}
      isToday={game.isToday}
      progress={game.progress}
      onDone={(results, me, saved) => {
        setJustFinished(true);
        setGame({ ...game, results, me, progress: [] });
        if (!saved) showToast('Your night was not saved. Log in to keep your streak.');
      }}
      onOutOfStep={reload}
    />
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
