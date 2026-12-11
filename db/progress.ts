import "server-only";
import { eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Delta, Snapshot } from "@/lib/progress-sync";
import { getDb } from "./client";
import { activityRows, lessonRows, problemRows, toSnapshot } from "./mappers";
import { dailyActivity, lessonTaskProgress, problemProgress, users } from "./schema";

const touchUser = (userId: string) =>
  getDb()
    .insert(users)
    .values({ id: userId })
    .onConflictDoUpdate({ target: users.id, set: { lastSeenAt: sql`now()` } });

/** Everything saved for this learner. */
export async function loadProgress(userId: string): Promise<Snapshot> {
  const db = getDb();
  const [, problems, lessons, activity] = await db.batch([
    touchUser(userId),
    db.select().from(problemProgress).where(eq(problemProgress.userId, userId)),
    db.select().from(lessonTaskProgress).where(eq(lessonTaskProgress.userId, userId)),
    db.select().from(dailyActivity).where(eq(dailyActivity.userId, userId)),
  ]);
  return toSnapshot(problems, lessons, activity);
}

/**
 * Save what changed, in one transaction. Merging happens in SQL, so two devices saving at once cannot
 * lose anything: solved stays solved, counters only go up, the first solve time is kept, and a missing
 * query does not erase a saved one.
 */
export async function saveDelta(userId: string, delta: Delta): Promise<void> {
  const db = getDb();
  const p = problemProgress;
  const statements: BatchItem<"pg">[] = [touchUser(userId)];
  const problems = problemRows(userId, delta);
  if (problems.length)
    statements.push(
      db
        .insert(p)
        .values(problems)
        .onConflictDoUpdate({
          target: [p.userId, p.problemSlug],
          set: {
            solved: sql`${p.solved} or excluded.solved`,
            solvedAt: sql`coalesce(${p.solvedAt}, excluded.solved_at)`,
            attempts: sql`greatest(${p.attempts}, excluded.attempts)`,
            hintsUsed: sql`greatest(${p.hintsUsed}, excluded.hints_used)`,
            lastQuery: sql`coalesce(excluded.last_query, ${p.lastQuery})`,
            updatedAt: sql`now()`,
          },
        }),
    );
  const lessons = lessonRows(userId, delta);
  if (lessons.length)
    statements.push(db.insert(lessonTaskProgress).values(lessons).onConflictDoNothing());
  const days = activityRows(userId, delta);
  if (days.length) {
    const d = dailyActivity;
    statements.push(
      db
        .insert(d)
        .values(days)
        .onConflictDoUpdate({
          target: [d.userId, d.day],
          set: {
            attempts: sql`greatest(${d.attempts}, excluded.attempts)`,
            solves: sql`greatest(${d.solves}, excluded.solves)`,
            tasks: sql`greatest(${d.tasks}, excluded.tasks)`,
          },
        }),
    );
  }
  await db.batch(statements as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
}

/** Forget everything saved for this learner (their account row stays). */
export async function clearProgress(userId: string): Promise<void> {
  const db = getDb();
  await db.batch([
    db.delete(problemProgress).where(eq(problemProgress.userId, userId)),
    db.delete(lessonTaskProgress).where(eq(lessonTaskProgress.userId, userId)),
    db.delete(dailyActivity).where(eq(dailyActivity.userId, userId)),
  ]);
}
