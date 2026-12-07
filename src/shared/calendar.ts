// Puzzle days are UTC calendar days, written as YYYY-MM-DD.

export const EPOCH = '2026-12-07';
const DAY_MS = 86_400_000;

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const isDateString = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

export const utcDate = (at: Date = new Date()): string =>
  at.toISOString().slice(0, 10);

const toMs = (date: string): number => Date.parse(`${date}T00:00:00Z`);

export const addDays = (date: string, days: number): string =>
  utcDate(new Date(toMs(date) + days * DAY_MS));

export const puzzleNumber = (date: string): number =>
  Math.round((toMs(date) - toMs(EPOCH)) / DAY_MS) + 1;

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (date: string): number =>
  (new Date(toMs(date)).getUTCDay() + 6) % 7;

export const weekdayName = (date: string): string =>
  WEEKDAYS[weekdayIndex(date)] ?? '';

export const shortDate = (date: string): string => {
  const d = new Date(toMs(date));
  return `${MONTHS[d.getUTCMonth()] ?? ''} ${d.getUTCDate()}`;
};

export const longDate = (date: string): string =>
  `${weekdayName(date)}, ${shortDate(date)}`;

export const msUntilNextDay = (now: number = Date.now()): number =>
  DAY_MS - (now % DAY_MS);
