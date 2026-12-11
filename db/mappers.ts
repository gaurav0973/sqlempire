/** Pure translation between the API's shapes and database rows (kept apart from the queries so tests can reach it). */
import type { Delta, Snapshot } from "@/lib/progress-sync";
import type { dailyActivity, lessonTaskProgress, problemProgress } from "./schema";

type ProblemRow = typeof problemProgress.$inferSelect;
type LessonRow = typeof lessonTaskProgress.$inferSelect;
type ActivityRow = typeof dailyActivity.$inferSelect;

export function toSnapshot(
  problems: ProblemRow[],
  lessons: LessonRow[],
  activity: ActivityRow[] = [],
): Snapshot {
  const out: Snapshot = { problems: {}, lessons: {}, activity: {} };
  for (const r of problems) {
    out.problems[r.problemSlug] = {
      solved: r.solved,
      attempts: r.attempts,
      hintsUsed: r.hintsUsed,
      ...(r.lastQuery !== null ? { lastQuery: r.lastQuery } : {}),
      ...(r.solvedAt ? { solvedAt: r.solvedAt.toISOString() } : {}),
    };
  }
  for (const r of lessons) (out.lessons[r.lessonSlug] ??= []).push(r.taskIndex);
  for (const tasks of Object.values(out.lessons)) tasks.sort((a, b) => a - b);
  for (const r of activity)
    out.activity[r.day] = { attempts: r.attempts, solves: r.solves, tasks: r.tasks };
  return out;
}

/**
 * Problem rows from a browser's delta. A solve is never taken from the browser: only the check route,
 * after checking the answer itself, marks a problem solved. So `solved` is always false here, and the
 * save keeps whatever the database already holds.
 */
export function problemRows(userId: string, delta: Delta) {
  return Object.entries(delta.problems).map(([problemSlug, p]) => ({
    userId,
    problemSlug,
    solved: false,
    solvedAt: null,
    attempts: p.attempts,
    hintsUsed: p.hintsUsed,
    lastQuery: p.lastQuery ?? null,
  }));
}

/**
 * What a checked problem submission changes, given whether the problem was already solved. The rules
 * match the browser's (store/sinks.ts): every submission before the solve counts as an attempt, the one
 * that solves it included; once solved, a passing resubmission changes nothing and a failing one is only
 * logged for the day.
 */
export function problemSubmitEffect(alreadySolved: boolean, pass: boolean) {
  return {
    /** Added to the problem's attempt count. */
    attempts: alreadySolved ? 0 : 1,
    /** Added to the day's submissions. */
    dayAttempts: alreadySolved && pass ? 0 : 1,
    firstSolve: pass && !alreadySolved,
  };
}

export const activityRows = (userId: string, delta: Delta) =>
  Object.entries(delta.activity).map(([day, a]) => ({ userId, day, ...a }));
