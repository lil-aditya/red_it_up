import { useEffect, useRef, useState, type RefObject } from 'react';

/** Largest width×height with the given aspect ratio that fits the element. */
export const useFit = (
  ratio: number,
  reserveHeight = 0
): [RefObject<HTMLDivElement | null>, { width: number; height: number }] => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height: full } = el.getBoundingClientRect();
      const height = full - reserveHeight;
      if (width <= 0 || height <= 0) return;
      const w = Math.min(width, height * ratio);
      setSize({ width: Math.floor(w), height: Math.floor(w / ratio) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ratio, reserveHeight]);
  return [ref, size];
};

export const useNow = (intervalMs: number): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
};
