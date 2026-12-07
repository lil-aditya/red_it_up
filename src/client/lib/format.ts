export const clock = (seconds: number | null): string => {
  if (seconds === null || seconds >= 99_999) return '—';
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
};

export const countdown = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
};

export const plural = (n: number, one: string, many: string = `${one}s`): string =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;
