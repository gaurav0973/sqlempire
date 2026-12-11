/**
 * The rules for keeping a learner's progress in two places (the browser and the account). Pure: no
 * network, no storage, no framework, so the browser and the server share it and tests can reach it.
 */
import { z } from "zod";
import type { ProblemProgress, ProgressState } from "@/store/types";

/** The part of the progress state that belongs to the account. Layout, theme and speed stay on the device. */
export type Snapshot = Pick<ProgressState, "problems" | "lessons" | "activity">;

export const emptySnapshot = (): Snapshot => ({ problems: {}, lessons: {}, activity: {} });

const slug = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/);

export const ProblemProgressSchema = z.object({
  solved: z.boolean(),
  attempts: z.number().int().min(0).max(100_000),
  hintsUsed: z.number().int().min(0).max(3),
  lastQuery: z.string().max(10_000).optional(),
  solvedAt: z.iso.datetime().optional(),
});

const dayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.number().int().min(0).max(100_000);
export const DayActivitySchema = z.object({ attempts: count, solves: count, tasks: count });

/** What the browser sends: only what changed, never the whole state. */
export const DeltaSchema = z.object({
  problems: z
    .record(slug, ProblemProgressSchema)
    .refine((o) => Object.keys(o).length <= 100, "too many problems")
    .default({}),
  lessons: z
    .array(z.object({ lesson: slug, task: z.number().int().min(0).max(49) }))
    .max(500)
    .default([]),
  activity: z
    .record(dayKey, DayActivitySchema)
    .refine((o) => Object.keys(o).length <= 1000, "too many days")
    .default({}),
});
export type Delta = z.output<typeof DeltaSchema>;

/** The largest request body the API reads. A full 50-problem delta with long queries stays well under it. */
export const MAX_BODY_BYTES = 600_000;

export const isEmptyDelta = (d: Delta) =>
  Object.keys(d.problems).length === 0 &&
  d.lessons.length === 0 &&
  Object.keys(d.activity).length === 0;

/** Null when every slug and task number in the delta exists in the content, otherwise why not. */
export function unknownContent(
  delta: Delta,
  known: { problems: readonly string[]; lessons: Readonly<Record<string, number>> },
): string | null {
  for (const s of Object.keys(delta.problems))
    if (!known.problems.includes(s)) return `unknown problem "${s}"`;
  for (const { lesson, task } of delta.lessons) {
    const tasks = known.lessons[lesson];
    if (tasks === undefined) return `unknown lesson "${lesson}"`;
    if (task >= tasks) return `lesson "${lesson}" has no task ${task + 1}`;
  }
  return null;
}

const DAY_MS = 86_400_000;

/**
 * Null when every activity day is plausible: a real calendar date, not further ahead than the next day in
 * the furthest-ahead time zone (UTC+14), and not before 2020. Streaks are self-reported, so this only keeps
 * out nonsense; it does not try to prove the learner was active.
 */
export function badActivity(delta: Delta, now: Date = new Date()): string | null {
  for (const day of Object.keys(delta.activity)) {
    const bad = badDay(day, now);
    if (bad) return bad;
  }
  return null;
}

/** Null when `day` is a plausible local date for a learner (see badActivity), otherwise why not. */
export function badDay(day: string, now: Date = new Date()): string | null {
  const latest = new Date(now.getTime() + 2 * DAY_MS).toISOString().slice(0, 10);
  const t = Date.parse(`${day}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    Number.isNaN(t) ||
    new Date(t).toISOString().slice(0, 10) !== day
  )
    return `"${day}" is not a date`;
  if (day > latest) return `"${day}" is in the future`;
  if (day < "2020-01-01") return `"${day}" is too long ago`;
  return null;
}

/** The learner's day when it is plausible, otherwise today in UTC. */
export const dayOrToday = (day: string | undefined | null, now: Date = new Date()): string =>
  day && !badDay(day, now) ? day : now.toISOString().slice(0, 10);

const earliest = (a?: string, b?: string) => (a && b ? (a < b ? a : b) : (a ?? b));

/**
 * Merge two versions of one problem. Nothing is ever lost: solved stays solved, counters take the larger
 * value, the earliest solve time wins, and the saved query is `a`'s (the device being used) unless it has none.
 */
export function mergeProblem(a: ProblemProgress, b: ProblemProgress): ProblemProgress {
  const out: ProblemProgress = {
    solved: a.solved || b.solved,
    attempts: Math.max(a.attempts, b.attempts),
    hintsUsed: Math.max(a.hintsUsed, b.hintsUsed),
  };
  const lastQuery = a.lastQuery ?? b.lastQuery;
  if (lastQuery !== undefined) out.lastQuery = lastQuery;
  const solvedAt = earliest(a.solvedAt, b.solvedAt);
  if (solvedAt !== undefined) out.solvedAt = solvedAt;
  return out;
}

/** Merge the progress on this device (`local`) with the account's (`remote`). Order of the arguments matters only for `lastQuery`. */
export function mergeProgress(local: Snapshot, remote: Snapshot): Snapshot {
  const problems: Snapshot["problems"] = {};
  for (const s of new Set([...Object.keys(local.problems), ...Object.keys(remote.problems)])) {
    const a = local.problems[s];
    const b = remote.problems[s];
    problems[s] = a && b ? mergeProblem(a, b) : (a ?? b)!;
  }
  const lessons: Snapshot["lessons"] = {};
  for (const s of new Set([...Object.keys(local.lessons), ...Object.keys(remote.lessons)]))
    lessons[s] = [...new Set([...(local.lessons[s] ?? []), ...(remote.lessons[s] ?? [])])].sort(
      (x, y) => x - y,
    );
  const activity: Snapshot["activity"] = {};
  for (const day of new Set([...Object.keys(local.activity), ...Object.keys(remote.activity)])) {
    const a = local.activity[day];
    const b = remote.activity[day];
    // Counters only grow, so the larger value is the later one. Two devices on one day are not added up.
    activity[day] = {
      attempts: Math.max(a?.attempts ?? 0, b?.attempts ?? 0),
      solves: Math.max(a?.solves ?? 0, b?.solves ?? 0),
      tasks: Math.max(a?.tasks ?? 0, b?.tasks ?? 0),
    };
  }
  return { problems, lessons, activity };
}

const sameProblem = (a: ProblemProgress | undefined, b: ProblemProgress) =>
  !!a &&
  a.solved === b.solved &&
  a.attempts === b.attempts &&
  a.hintsUsed === b.hintsUsed &&
  a.lastQuery === b.lastQuery &&
  a.solvedAt === b.solvedAt;

/** What `next` has that `synced` (what the server is known to hold) does not. */
export function diffProgress(synced: Snapshot, next: Snapshot): Delta {
  const problems: Delta["problems"] = {};
  for (const [s, p] of Object.entries(next.problems))
    if (!sameProblem(synced.problems[s], p)) problems[s] = p;
  const lessons: Delta["lessons"] = [];
  for (const [lesson, tasks] of Object.entries(next.lessons))
    for (const task of tasks)
      if (!synced.lessons[lesson]?.includes(task)) lessons.push({ lesson, task });
  const activity: Delta["activity"] = {};
  for (const [day, a] of Object.entries(next.activity)) {
    const s = synced.activity[day];
    if (!s || s.attempts !== a.attempts || s.solves !== a.solves || s.tasks !== a.tasks)
      activity[day] = a;
  }
  return { problems, lessons, activity };
}

/** The snapshot after the server has accepted `delta`. */
export function applyDelta(synced: Snapshot, delta: Delta): Snapshot {
  const lessons = { ...synced.lessons };
  for (const { lesson, task } of delta.lessons)
    lessons[lesson] = [...new Set([...(lessons[lesson] ?? []), task])].sort((x, y) => x - y);
  return {
    problems: { ...synced.problems, ...delta.problems },
    lessons,
    activity: { ...synced.activity, ...delta.activity },
  };
}
