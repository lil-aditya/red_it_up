import type { PublicPuzzle } from './puzzle';

export type MeStats = {
  loggedIn: boolean;
  username: string | null;
  /** Consecutive daily nights played, counting today or yesterday. */
  streak: number;
  best: number;
  played: number;
  pars: number;
};

export type LeaderEntry = {
  name: string;
  lit: number;
  seconds: number;
  avatar: string | null;
};

export type CrowdStats = {
  players: number;
  parCount: number;
  /** lanterns lit → number of players */
  histogram: Record<string, number>;
  /** cell → how many players struck a match there */
  strikes: Record<string, number>;
  leaders: LeaderEntry[];
};

export type MyNight = {
  lit: number;
  strikes: number[];
  seconds: number | null;
  rank: number | null;
  /** Other players who struck exactly the same lanterns. */
  twins: number;
  commented: boolean;
};

export type Results = {
  mine: MyNight;
  crowd: CrowdStats;
  solution: number[];
};

export type GameResponse = {
  type: 'game';
  puzzle: PublicPuzzle;
  isToday: boolean;
  nextDayName: string;
  me: MeStats;
  subreddit: string;
  subscribed: boolean;
  /** Matches already struck tonight (the night is still going). */
  progress: number[];
  results: Results | null;
};

export type SummaryResponse = {
  type: 'summary';
  puzzle: PublicPuzzle;
  isToday: boolean;
  players: number;
  parCount: number;
  me: MeStats;
  myLit: number | null;
  inProgress: boolean;
};

/** Every strike so far, ending with the new one. */
export type StrikeRequest = { strikes: number[] };

export type StrikeResponse = {
  type: 'strike';
  strikes: number[];
  done: boolean;
  results: Results | null;
  me: MeStats;
  /** False when the night could not be saved (logged out with no device id). */
  saved: boolean;
};

export type CommentRequest = { note: string };
export type CommentResponse = { type: 'comment'; ok: true };

export type SubscribeResponse = { type: 'subscribe'; ok: true };

export type ErrorResponse = { status: 'error'; message: string };
