import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { RecentSubmissionRow, SubmissionRow } from "@/lib/answer-check";
import type { Delta, Snapshot } from "@/lib/progress-sync";
import { getDb } from "./client";
import { activityRows, problemRows, problemSubmitEffect, toSnapshot } from "./mappers";
import {
  dailyActivity,
  lessonTaskProgress,
  problemProgress,
  submissions,
  userBadges,
  users,
} from "./schema";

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
 * Save what the browser says changed, in one transaction: the saved query, attempts, hints and the daily
 * counts. Merging happens in SQL, so two devices saving at once cannot lose anything: counters only go up
 * and a missing query does not erase a saved one.
 *
 * Solves and passed lesson tasks are **not** taken from here: only the check routes write them, after the
 * server has checked the answer (see recordProblemSubmission and recordLessonSubmission).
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
            attempts: sql`greatest(${p.attempts}, excluded.attempts)`,
            hintsUsed: sql`greatest(${p.hintsUsed}, excluded.hints_used)`,
            lastQuery: sql`coalesce(excluded.last_query, ${p.lastQuery})`,
            updatedAt: sql`now()`,
          },
        }),
    );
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
    db.delete(submissions).where(eq(submissions.userId, userId)),
    db.delete(userBadges).where(eq(userBadges.userId, userId)),
  ]);
}

/** Remove the learner entirely; every table cascades from `users`. Used when their Clerk account is deleted. */
export async function deleteUser(userId: string): Promise<void> {
  await getDb().delete(users).where(eq(users.id, userId));
}

const countOnDay = (
  userId: string,
  day: string,
  add: { attempts?: number; solves?: number; tasks?: number },
) => {
  const d = dailyActivity;
  const v = { attempts: add.attempts ?? 0, solves: add.solves ?? 0, tasks: add.tasks ?? 0 };
  return getDb()
    .insert(d)
    .values({ userId, day, ...v })
    .onConflictDoUpdate({
      target: [d.userId, d.day],
      set: {
        attempts: sql`${d.attempts} + ${v.attempts}`,
        solves: sql`${d.solves} + ${v.solves}`,
        tasks: sql`${d.tasks} + ${v.tasks}`,
      },
    });
};

/** Save that the learner has revealed the first `count` hints of a problem (the count never goes down). */
export async function recordHints(userId: string, slug: string, count: number): Promise<void> {
  const db = getDb();
  const p = problemProgress;
  await db.batch([
    touchUser(userId),
    db
      .insert(p)
      .values({ userId, problemSlug: slug, hintsUsed: count })
      .onConflictDoUpdate({
        target: [p.userId, p.problemSlug],
        set: {
          hintsUsed: sql`greatest(${p.hintsUsed}, excluded.hints_used)`,
          updatedAt: sql`now()`,
        },
      }),
  ]);
}

export interface CheckedSubmission {
  query: string;
  pass: boolean;
  /** The verdict kind, or "error" when the query could not run. */
  verdict: string;
  /** The learner's local date. */
  day: string;
}

/**
 * Save a problem submission the server has checked: the submission itself, the problem's attempts,
 * solve and last query, and the day's counts. Returns whether this was the first solve.
 */
export async function recordProblemSubmission(
  userId: string,
  slug: string,
  s: CheckedSubmission,
): Promise<{ firstSolve: boolean }> {
  const db = getDb();
  const p = problemProgress;
  const [prev] = await db
    .select({ solved: p.solved })
    .from(p)
    .where(and(eq(p.userId, userId), eq(p.problemSlug, slug)));
  const effect = problemSubmitEffect(!!prev?.solved, s.pass);
  const statements: BatchItem<"pg">[] = [
    touchUser(userId),
    db
      .insert(p)
      .values({
        userId,
        problemSlug: slug,
        solved: s.pass,
        solvedAt: s.pass ? new Date() : null,
        attempts: effect.attempts,
        lastQuery: s.query,
      })
      .onConflictDoUpdate({
        target: [p.userId, p.problemSlug],
        set: {
          solved: sql`${p.solved} or excluded.solved`,
          solvedAt: sql`coalesce(${p.solvedAt}, excluded.solved_at)`,
          attempts: sql`${p.attempts} + ${effect.attempts}`,
          lastQuery: sql`excluded.last_query`,
          updatedAt: sql`now()`,
        },
      }),
    db.insert(submissions).values({
      userId,
      kind: "problem",
      slug,
      query: s.query,
      pass: s.pass,
      verdict: s.verdict,
    }),
  ];
  if (effect.dayAttempts || effect.firstSolve)
    statements.push(
      countOnDay(userId, s.day, {
        attempts: effect.dayAttempts,
        solves: effect.firstSolve ? 1 : 0,
      }),
    );
  await db.batch(statements as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  return { firstSolve: effect.firstSolve };
}

/** Save a lesson task submission the server has checked; a pass marks the task done (and counts it once for the day). */
export async function recordLessonSubmission(
  userId: string,
  lesson: string,
  task: number,
  s: CheckedSubmission,
): Promise<void> {
  const db = getDb();
  const l = lessonTaskProgress;
  const statements: BatchItem<"pg">[] = [
    touchUser(userId),
    db.insert(submissions).values({
      userId,
      kind: "lesson",
      slug: lesson,
      task,
      query: s.query,
      pass: s.pass,
      verdict: s.verdict,
    }),
  ];
  if (s.pass) {
    const [prev] = await db
      .select({ task: l.taskIndex })
      .from(l)
      .where(and(eq(l.userId, userId), eq(l.lessonSlug, lesson), eq(l.taskIndex, task)));
    statements.push(
      db.insert(l).values({ userId, lessonSlug: lesson, taskIndex: task }).onConflictDoNothing(),
    );
    if (!prev) statements.push(countOnDay(userId, s.day, { tasks: 1 }));
  }
  await db.batch(statements as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
}

/** The learner's latest submissions for one problem or lesson, newest first. */
export async function listSubmissions(
  userId: string,
  kind: "problem" | "lesson",
  slug: string,
  limit: number,
): Promise<SubmissionRow[]> {
  const s = submissions;
  const rows = await getDb()
    .select({
      id: s.id,
      task: s.task,
      query: s.query,
      pass: s.pass,
      verdict: s.verdict,
      createdAt: s.createdAt,
    })
    .from(s)
    .where(and(eq(s.userId, userId), eq(s.kind, kind), eq(s.slug, slug)))
    .orderBy(desc(s.createdAt), desc(s.id))
    .limit(limit);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/**
 * Save the badges just earned (a badge already saved keeps its first date) and return every badge the
 * learner has, with when it was earned.
 */
export async function saveBadges(userId: string, earned: string[]): Promise<Map<string, string>> {
  const db = getDb();
  const b = userBadges;
  const read = db.select().from(b).where(eq(b.userId, userId));
  const rows = earned.length
    ? (
        await db.batch([
          touchUser(userId),
          db
            .insert(b)
            .values(earned.map((badgeId) => ({ userId, badgeId })))
            .onConflictDoNothing(),
          read,
        ])
      )[2]
    : await read;
  return new Map(rows.map((r) => [r.badgeId, r.earnedAt.toISOString()]));
}

/** The learner's latest submissions across every problem and lesson, newest first. */
export async function listRecentSubmissions(
  userId: string,
  limit: number,
): Promise<RecentSubmissionRow[]> {
  const s = submissions;
  const rows = await getDb()
    .select({
      id: s.id,
      kind: s.kind,
      slug: s.slug,
      task: s.task,
      query: s.query,
      pass: s.pass,
      verdict: s.verdict,
      createdAt: s.createdAt,
    })
    .from(s)
    .where(eq(s.userId, userId))
    .orderBy(desc(s.createdAt), desc(s.id))
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    kind: r.kind as "problem" | "lesson",
    createdAt: r.createdAt.toISOString(),
  }));
}
