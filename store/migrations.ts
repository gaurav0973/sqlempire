import { emptyProgress, PROGRESS_VERSION, type ProgressState } from "./types";

type AnyRecord = Record<string, unknown>;

/**
 * Ordered migrations: `migrations[n]` upgrades data from version n to n+1.
 * v1 (pre-release) stored `completed: number[]` and `xp`; v2 is the current shape.
 */
const migrations: Record<number, (data: AnyRecord) => AnyRecord> = {
  1: (d) => {
    const completed = Array.isArray(d.completed) ? (d.completed as unknown[]).filter((x) => typeof x === "number") : [];
    const levels: AnyRecord = {};
    for (const id of completed as number[])
      levels[String(id)] = { completed: true, stars: 1, hintsUsed: 0, attempts: 1, xpAwarded: 0 };
    return { ...emptyProgress(), xp: typeof d.xp === "number" ? d.xp : 0, levels, version: 2 };
  },
};

const isObj = (x: unknown): x is AnyRecord => typeof x === "object" && x !== null && !Array.isArray(x);

/** Bring any stored blob up to the current version, repairing what can be repaired. */
export function migrate(raw: unknown): ProgressState {
  if (!isObj(raw)) return emptyProgress();
  let data: AnyRecord = raw;
  let v = typeof data.version === "number" ? data.version : 1;
  if (v > PROGRESS_VERSION) return emptyProgress(); // data from a newer app version we can't read
  while (v < PROGRESS_VERSION) {
    const step = migrations[v];
    if (!step) return emptyProgress();
    data = step(data);
    v++;
  }
  return sanitize(data);
}

function sanitize(d: AnyRecord): ProgressState {
  const num = (x: unknown, fallback: number) => (typeof x === "number" && Number.isFinite(x) ? x : fallback);
  const levels: ProgressState["levels"] = {};
  if (isObj(d.levels)) {
    for (const [k, l] of Object.entries(d.levels)) {
      if (!isObj(l)) continue;
      levels[k] = {
        completed: l.completed === true,
        stars: Math.max(0, Math.min(3, num(l.stars, 0))),
        hintsUsed: Math.max(0, Math.min(3, num(l.hintsUsed, 0))),
        attempts: Math.max(0, num(l.attempts, 0)),
        xpAwarded: Math.max(0, num(l.xpAwarded, 0)),
        lastQuery: typeof l.lastQuery === "string" ? l.lastQuery.slice(0, 10_000) : undefined,
        completedAt: typeof l.completedAt === "string" ? l.completedAt : undefined,
      };
    }
  }
  const s = isObj(d.streak) ? d.streak : {};
  const st = isObj(d.settings) ? d.settings : {};
  return {
    version: PROGRESS_VERSION,
    xp: Math.max(0, num(d.xp, 0)),
    levels,
    streak: {
      current: Math.max(0, num(s.current, 0)),
      best: Math.max(0, num(s.best, 0)),
      lastActiveDay: typeof s.lastActiveDay === "string" ? s.lastActiveDay : null,
    },
    jumpAhead: d.jumpAhead === true,
    settings: {
      reducedMotion: st.reducedMotion === "on" || st.reducedMotion === "off" ? st.reducedMotion : "system",
      speed: Math.max(0.25, Math.min(4, num(st.speed, 1))),
    },
  };
}
