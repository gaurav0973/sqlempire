import { MAX_HINTS } from "./rules";
import { emptyProgress, PROGRESS_VERSION, type ProgressState } from "./types";

type AnyRecord = Record<string, unknown>;

const isObj = (x: unknown): x is AnyRecord =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const num = (x: unknown, fallback: number) =>
  typeof x === "number" && Number.isFinite(x) ? x : fallback;
const speedOf = (d: AnyRecord) => (isObj(d.settings) ? num(d.settings.speed, 1) : 1);

/**
 * Ordered migrations: `migrations[n]` upgrades data from version n to n+1.
 * v1 and v2 tracked the earlier "levels" curriculum, which no longer exists, so their progress can't
 * be carried over; only the visualizer speed setting survives.
 */
const migrations: Record<number, (data: AnyRecord) => AnyRecord> = {
  1: (d) => ({ version: 2, settings: { speed: speedOf(d) } }),
  2: (d) => ({ ...emptyProgress(), version: 3, settings: { speed: speedOf(d) } }),
  // v4 adds lesson progress, which used to live in its own localStorage key.
  3: (d) => ({ ...d, version: 4, lessons: {} }),
  // v5 adds the day-by-day activity behind streaks and the profile graph.
  4: (d) => ({ ...d, version: 5, activity: {} }),
};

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
  const problems: ProgressState["problems"] = {};
  if (isObj(d.problems)) {
    for (const [k, p] of Object.entries(d.problems)) {
      if (!isObj(p) || !/^[a-z0-9-]+$/.test(k)) continue;
      problems[k] = {
        solved: p.solved === true,
        attempts: Math.max(0, num(p.attempts, 0)),
        hintsUsed: Math.max(0, Math.min(MAX_HINTS, num(p.hintsUsed, 0))),
        lastQuery: typeof p.lastQuery === "string" ? p.lastQuery.slice(0, 10_000) : undefined,
        solvedAt: typeof p.solvedAt === "string" ? p.solvedAt : undefined,
      };
    }
  }
  return {
    version: PROGRESS_VERSION,
    problems,
    lessons: cleanLessons(d.lessons),
    activity: cleanActivity(d.activity),
    settings: { speed: Math.max(0.25, Math.min(4, speedOf(d))) },
  };
}

/** Keep only well-formed lesson slugs with lists of whole, non-negative task numbers, sorted. */
export function cleanLessons(raw: unknown): ProgressState["lessons"] {
  const out: ProgressState["lessons"] = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!/^[a-z0-9-]+$/.test(k) || !Array.isArray(v)) continue;
    const tasks = [...new Set(v.filter((n): n is number => Number.isInteger(n) && n >= 0))];
    if (tasks.length) out[k] = tasks.sort((a, b) => a - b);
  }
  return out;
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const count = (x: unknown) => Math.max(0, Math.min(100_000, Math.floor(num(x, 0))));

/** Keep only well-formed days with whole, non-negative counts; drop days with nothing in them. */
export function cleanActivity(raw: unknown): ProgressState["activity"] {
  const out: ProgressState["activity"] = {};
  if (!isObj(raw)) return out;
  for (const [day, v] of Object.entries(raw)) {
    if (!DAY_KEY.test(day) || !isObj(v)) continue;
    const a = { attempts: count(v.attempts), solves: count(v.solves), tasks: count(v.tasks) };
    if (a.attempts + a.solves + a.tasks > 0) out[day] = a;
  }
  return out;
}
