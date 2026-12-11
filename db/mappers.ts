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

export function problemRows(userId: string, delta: Delta) {
  return Object.entries(delta.problems).map(([problemSlug, p]) => ({
    userId,
    problemSlug,
    solved: p.solved,
    solvedAt: p.solvedAt ? new Date(p.solvedAt) : null,
    attempts: p.attempts,
    hintsUsed: p.hintsUsed,
    lastQuery: p.lastQuery ?? null,
  }));
}

export const lessonRows = (userId: string, delta: Delta) =>
  delta.lessons.map(({ lesson, task }) => ({ userId, lessonSlug: lesson, taskIndex: task }));

export const activityRows = (userId: string, delta: Delta) =>
  Object.entries(delta.activity).map(([day, a]) => ({ userId, day, ...a }));
