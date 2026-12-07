import type { Db } from '../../src/server/core/game';

/** Minimal in-memory Redis for local previews and tests. */
export const memoryDb = (): Db => {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();
  const hash = (k: string) => hashes.get(k) ?? hashes.set(k, new Map()).get(k)!;
  const zset = (k: string) => zsets.get(k) ?? zsets.set(k, new Map()).get(k)!;
  const sorted = (k: string) =>
    [...zset(k).entries()]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => a.score - b.score || a.member.localeCompare(b.member));
  return {
    get: async (k) => strings.get(k),
    set: async (k, v, o) => {
      if (o?.nx && strings.has(k)) return '';
      strings.set(k, v);
      return 'OK';
    },
    incrBy: async (k, n) => {
      const v = Number(strings.get(k) ?? 0) + n;
      strings.set(k, String(v));
      return v;
    },
    hGet: async (k, f) => hash(k).get(f),
    hGetAll: async (k) => Object.fromEntries(hash(k)),
    hSet: async (k, fv) => {
      const h = hash(k);
      let added = 0;
      for (const [f, v] of Object.entries(fv)) {
        if (!h.has(f)) added++;
        h.set(f, v);
      }
      return added;
    },
    hSetNX: async (k, f, v) => {
      const h = hash(k);
      if (h.has(f)) return 0;
      h.set(f, v);
      return 1;
    },
    hIncrBy: async (k, f, n) => {
      const h = hash(k);
      const v = Number(h.get(f) ?? 0) + n;
      h.set(f, String(v));
      return v;
    },
    zAdd: async (k, ...members) => {
      const z = zset(k);
      let added = 0;
      for (const m of members) {
        if (!z.has(m.member)) added++;
        z.set(m.member, m.score);
      }
      return added;
    },
    zRange: async (k, start, stop) => {
      const all = sorted(k);
      const s = Number(start);
      const e = Number(stop);
      return all.slice(s, e < 0 ? all.length + e + 1 : e + 1);
    },
    zRank: async (k, m) => {
      const i = sorted(k).findIndex((x) => x.member === m);
      return i < 0 ? undefined : i;
    },
    zCard: async (k) => zset(k).size,
  };
};
