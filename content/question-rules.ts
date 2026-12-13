/**
 * The rules for a theory question or a catch, and how each list is ordered. Plain code with no database
 * in it, so the dashboard's save routes, the seed script and the tests all use the same rules.
 */
import { z } from "zod";
import {
  INTERVIEW_KINDS,
  THEORY_TOPICS,
  type InterviewQuestion,
  type TheoryQuestion,
} from "./schema";

const balanced = (t: string) => (t.match(/`/g) ?? []).length % 2 === 0;
const noDash = (t: string) => !t.includes("\u2014");

/** Text a person types: trimmed, and an empty example means no example. */
const text = (s: z.ZodString) => z.preprocess((v) => (typeof v === "string" ? v.trim() : v), s);
const example = z.preprocess(
  (v) => (typeof v === "string" ? v.trim() || null : v),
  z.string().max(1000).nullable().optional(),
);

/** A question or answer: trimmed, between `min` and `max` characters, code marks in pairs, no em dashes. */
const prose = (what: string, min: number, max: number) =>
  text(
    z
      .string()
      .min(min, `The ${what} needs at least ${min} characters.`)
      .max(max, `The ${what} can be at most ${max} characters.`),
  )
    .refine(balanced, `The ${what} has a \`backtick\` left open: code marks come in pairs.`)
    .refine(noDash, `The ${what} has an em dash: use a comma, colon or full stop.`);

export const TheoryInput = z.object({
  topic: z.enum(THEORY_TOPICS.map((t) => t.slug) as [string, ...string[]]),
  question: prose("question", 10, 200),
  answer: prose("answer", 10, 400),
  example,
});
export type TheoryInput = z.infer<typeof TheoryInput>;

export const CatchInput = z.object({
  lesson: text(z.string().min(1)),
  kind: z.enum(INTERVIEW_KINDS),
  question: prose("question", 10, 200),
  answer: prose("answer", 10, 360),
  example: example.refine(
    (v) => v == null || /^(SELECT|WITH|DELETE)\b/.test(v),
    "The example must be a query: it starts with SELECT, WITH or DELETE.",
  ),
});
export type CatchInput = z.infer<typeof CatchInput>;

export type Kind = "theory" | "catches";
export const isKind = (k: unknown): k is Kind => k === "theory" || k === "catches";
export type QuestionInput = TheoryInput | CatchInput;

/**
 * Check what was typed for a question of this kind. A catch must also name a lesson in `lessonSlugs`.
 * The problems are readable lines, for the dashboard to show.
 */
export function parseQuestion(
  kind: Kind,
  body: unknown,
  lessonSlugs: readonly string[],
): { ok: true; data: QuestionInput } | { ok: false; problems: string[] } {
  const r = (kind === "theory" ? TheoryInput : CatchInput).safeParse(body);
  if (!r.success) return { ok: false, problems: r.error.issues.map((i) => i.message) };
  if ("lesson" in r.data && !lessonSlugs.includes(r.data.lesson))
    return { ok: false, problems: ["There is no such lesson."] };
  return { ok: true, data: r.data };
}

/** Theory questions in reading order: the topic's place in THEORY_TOPICS, then position, then id. */
export function sortTheory<T extends { id: number; topic: string; position: number }>(
  rows: T[],
): T[] {
  const at = (t: string) => THEORY_TOPICS.findIndex((x) => x.slug === t);
  return [...rows].sort(
    (a, b) => at(a.topic) - at(b.topic) || a.position - b.position || a.id - b.id,
  );
}

/** Catches in course order: the lesson's place in `lessonOrder`, then position, then id. */
export function sortCatches<T extends { id: number; lesson: string; position: number }>(
  rows: T[],
  lessonOrder: readonly string[],
): T[] {
  const at = (l: string) => {
    const i = lessonOrder.indexOf(l);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...rows].sort(
    (a, b) => at(a.lesson) - at(b.lesson) || a.position - b.position || a.id - b.id,
  );
}

/** The questions as they read in `content/theory.json` and `content/interview.json`: numbered 1 to n. */
export const asTheoryFile = (rows: TheoryQuestion[]): TheoryQuestion[] =>
  rows.map((q, i) => ({ ...q, id: i + 1 }));
export const asCatchFile = (rows: InterviewQuestion[]): InterviewQuestion[] =>
  rows.map((q, i) => ({ ...q, id: i + 1 }));
