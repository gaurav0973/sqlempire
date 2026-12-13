/**
 * Turns a problem or a lesson task into a check job for the server's checker. Pure, so tests reach it;
 * the reference solutions are read here, on the server, and never leave it.
 */
import type { Lesson, Problem } from "@/content/schema";
import type { CheckJob } from "@/engine/check-job";
import type { SessionMode } from "@/engine/session";
import type { CheckOutcome } from "@/engine/types";
import { z } from "zod";
import { dayOrToday } from "./progress-sync";

const modeOf = (p: { kind: "query" | "mutation"; checkQuery?: string }): SessionMode =>
  p.kind === "mutation" ? { kind: "mutation", checkQuery: p.checkQuery! } : { kind: "query" };

export function problemJob(p: Problem, sql: string): CheckJob {
  return {
    key: `problem:${p.slug}`,
    tables: p.tables,
    mode: modeOf(p),
    sql,
    spec: {
      solutions: p.solutions,
      orderMatters: p.orderMatters,
      checkColumnNames: p.checkColumnNames,
    },
  };
}

/** Null when the lesson has no such task. */
export function lessonJob(l: Lesson, task: number, sql: string): CheckJob | null {
  const t = l.tasks[task];
  if (!t) return null;
  return {
    key: `lesson:${l.slug}`,
    tables: l.tables,
    mode: modeOf(l),
    sql,
    spec: {
      solutions: [t.solution],
      orderMatters: t.orderMatters ?? false,
      checkColumnNames: t.checkColumnNames ?? true,
    },
  };
}

/** What a submission saves about a check. A query that could not run is a failed "error". */
export function toSubmission(outcome: CheckOutcome, query: string, day: string | undefined) {
  return {
    query,
    pass: outcome.ok && outcome.verdict.pass,
    verdict: outcome.ok ? outcome.verdict.kind : "error",
    day: dayOrToday(day),
  };
}

/**
 * What the browser sends to a check route. `submit` false is the quiet check after Run (nothing is
 * saved); true is a submission, which is saved. `day` is the learner's local date, for the streak.
 */
export const CheckRequestSchema = z.object({
  sql: z.string().max(10_000),
  submit: z.boolean().default(false),
  day: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

/** One saved submission, as GET /api/submissions lists it. */
export interface SubmissionRow {
  id: number;
  /** The lesson task (0-based); null for a problem. */
  task: number | null;
  query: string;
  pass: boolean;
  /** The verdict kind, or "error" when the query could not run. */
  verdict: string;
  createdAt: string;
}

/** A submission in the latest-across-everything list: which problem or lesson it was for. */
export interface RecentSubmissionRow extends SubmissionRow {
  kind: "problem" | "lesson";
  slug: string;
}

/** What a check route answers: the check, plus `firstSolve` when a submission solved it for the first time. */
export type CheckResponse = CheckOutcome & { firstSolve?: boolean };
