import "server-only";
import { eq, sql } from "drizzle-orm";
import type { CatchInput, TheoryInput } from "@/content/question-rules";
import { sortCatches, sortTheory } from "@/content/question-rules";
import type { InterviewQuestion, TheoryQuestion } from "@/content/schema";
import { getDb } from "./client";
import { rows as raw } from "./raw";
import { catchQuestions, theoryQuestions } from "./schema";

/**
 * Theory questions and catches in the database. The site reads them through content/questions.ts (cached);
 * the dashboard's routes write them here. Order is the group's place (topic or lesson), then `position`.
 */

export type Kind = "theory" | "catches";

const toTheory = (r: typeof theoryQuestions.$inferSelect): TheoryQuestion => ({
  id: r.id,
  topic: r.topic,
  question: r.question,
  answer: r.answer,
  ...(r.example ? { example: r.example } : {}),
});

const toCatch = (r: typeof catchQuestions.$inferSelect): InterviewQuestion => ({
  id: r.id,
  lesson: r.lesson,
  kind: r.kind as InterviewQuestion["kind"],
  question: r.question,
  answer: r.answer,
  ...(r.example ? { example: r.example } : {}),
});

export async function listTheory(): Promise<TheoryQuestion[]> {
  const all = await getDb().select().from(theoryQuestions);
  return sortTheory(all).map(toTheory);
}

export async function listCatches(lessonOrder: readonly string[]): Promise<InterviewQuestion[]> {
  const all = await getDb().select().from(catchQuestions);
  return sortCatches(all, lessonOrder).map(toCatch);
}

/** The next free position at the end of a group. */
const nextPosition = async (
  table: "theory_questions" | "catch_questions",
  col: "topic" | "lesson",
  group: string,
) => {
  const [r] = await raw<{ p: number }>(
    sql`select coalesce(max(position), 0)::int + 1 as p from ${sql.raw(table)} where ${sql.raw(col)} = ${group}`,
  );
  return r?.p ?? 1;
};

export async function createTheory(v: TheoryInput): Promise<number> {
  const position = await nextPosition("theory_questions", "topic", v.topic);
  const [r] = await getDb()
    .insert(theoryQuestions)
    .values({
      topic: v.topic,
      question: v.question,
      answer: v.answer,
      example: v.example ?? null,
      position,
    })
    .returning({ id: theoryQuestions.id });
  return r!.id;
}

export async function updateTheory(id: number, v: TheoryInput): Promise<boolean> {
  const [cur] = await getDb().select().from(theoryQuestions).where(eq(theoryQuestions.id, id));
  if (!cur) return false;
  // Moving to another topic puts it at the end of that topic.
  const position =
    cur.topic === v.topic ? cur.position : await nextPosition("theory_questions", "topic", v.topic);
  await getDb()
    .update(theoryQuestions)
    .set({
      topic: v.topic,
      question: v.question,
      answer: v.answer,
      example: v.example ?? null,
      position,
      updatedAt: sql`now()`,
    })
    .where(eq(theoryQuestions.id, id));
  return true;
}

export async function deleteTheory(id: number): Promise<boolean> {
  const r = await getDb()
    .delete(theoryQuestions)
    .where(eq(theoryQuestions.id, id))
    .returning({ id: theoryQuestions.id });
  return r.length > 0;
}

export async function createCatch(v: CatchInput): Promise<number> {
  const position = await nextPosition("catch_questions", "lesson", v.lesson);
  const [r] = await getDb()
    .insert(catchQuestions)
    .values({
      lesson: v.lesson,
      kind: v.kind,
      question: v.question,
      answer: v.answer,
      example: v.example ?? null,
      position,
    })
    .returning({ id: catchQuestions.id });
  return r!.id;
}

export async function updateCatch(id: number, v: CatchInput): Promise<boolean> {
  const [cur] = await getDb().select().from(catchQuestions).where(eq(catchQuestions.id, id));
  if (!cur) return false;
  const position =
    cur.lesson === v.lesson
      ? cur.position
      : await nextPosition("catch_questions", "lesson", v.lesson);
  await getDb()
    .update(catchQuestions)
    .set({
      lesson: v.lesson,
      kind: v.kind,
      question: v.question,
      answer: v.answer,
      example: v.example ?? null,
      position,
      updatedAt: sql`now()`,
    })
    .where(eq(catchQuestions.id, id));
  return true;
}

export async function deleteCatch(id: number): Promise<boolean> {
  const r = await getDb()
    .delete(catchQuestions)
    .where(eq(catchQuestions.id, id))
    .returning({ id: catchQuestions.id });
  return r.length > 0;
}

/** Swap a question with its neighbour in the same topic or lesson. False when it cannot move that way. */
export async function moveQuestion(kind: Kind, id: number, dir: "up" | "down"): Promise<boolean> {
  const table = kind === "theory" ? "theory_questions" : "catch_questions";
  const col = kind === "theory" ? "topic" : "lesson";
  const [me] = await raw<{ g: string }>(
    sql`select ${sql.raw(col)} as g from ${sql.raw(table)} where id = ${id}`,
  );
  if (!me) return false;
  const group = await raw<{ id: number; position: number }>(
    sql`select id::int as id, position from ${sql.raw(table)} where ${sql.raw(col)} = ${me.g} order by position, id`,
  );
  const i = group.findIndex((r) => Number(r.id) === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= group.length) return false;
  // Positions are renumbered 1..n first so a swap always changes the order, even if two were equal.
  const order = group.map((r) => Number(r.id));
  [order[i], order[j]] = [order[j]!, order[i]!];
  const db = getDb();
  const t = kind === "theory" ? theoryQuestions : catchQuestions;
  const steps = order.map((rid, k) =>
    db
      .update(t)
      .set({ position: k + 1 })
      .where(eq(t.id, rid)),
  );
  await db.batch(steps as unknown as [(typeof steps)[number], ...(typeof steps)[number][]]);
  return true;
}

/**
 * Load the questions from the repo's files into the tables. Does nothing to a table that already has rows
 * unless `force`, which empties it first (so edits made on the dashboard are lost: use with care).
 */
export async function seedQuestions(
  theory: TheoryQuestion[],
  catches: InterviewQuestion[],
  force = false,
): Promise<{ theory: number; catches: number }> {
  const db = getDb();
  const out = { theory: 0, catches: 0 };
  const [t] = await raw<{ n: number }>(sql`select count(*)::int as n from theory_questions`);
  if (force || !t?.n) {
    if (force) await db.delete(theoryQuestions);
    const pos = new Map<string, number>();
    const values = theory.map((q) => {
      const position = (pos.get(q.topic) ?? 0) + 1;
      pos.set(q.topic, position);
      return {
        topic: q.topic,
        question: q.question,
        answer: q.answer,
        example: q.example ?? null,
        position,
      };
    });
    if (values.length) await db.insert(theoryQuestions).values(values);
    out.theory = values.length;
  }
  const [c] = await raw<{ n: number }>(sql`select count(*)::int as n from catch_questions`);
  if (force || !c?.n) {
    if (force) await db.delete(catchQuestions);
    const pos = new Map<string, number>();
    const values = catches.map((q) => {
      const position = (pos.get(q.lesson) ?? 0) + 1;
      pos.set(q.lesson, position);
      return {
        lesson: q.lesson,
        kind: q.kind,
        question: q.question,
        answer: q.answer,
        example: q.example ?? null,
        position,
      };
    });
    if (values.length) await db.insert(catchQuestions).values(values);
    out.catches = values.length;
  }
  return out;
}
