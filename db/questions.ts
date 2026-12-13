import "server-only";
import { eq, sql } from "drizzle-orm";
import { sortCatches, sortTheory, type Kind, type QuestionInput } from "@/content/question-rules";
import type { InterviewQuestion, TheoryQuestion } from "@/content/schema";
import { getDb } from "./client";
import { rows as raw } from "./raw";
import { catchQuestions, theoryQuestions } from "./schema";

/**
 * Theory questions and catches in the database. The site reads them through content/questions.ts (cached);
 * the dashboard's routes write them here. Order is the group's place (topic or lesson), then `position`.
 */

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

/**
 * Where each kind lives and what its questions are grouped by. The two tables share `id`, `question`,
 * `answer`, `example`, `position` and `updatedAt`; a parsed input holds exactly its table's other columns.
 */
const KINDS = {
  theory: { table: theoryQuestions, name: "theory_questions", group: "topic" },
  catches: { table: catchQuestions, name: "catch_questions", group: "lesson" },
} as const;

/** One table type for the queries, which only touch what both tables have. */
const tableOf = (kind: Kind) => KINDS[kind].table as typeof theoryQuestions;

const groupOf = (kind: Kind, v: object) => (v as Record<string, string>)[KINDS[kind].group]!;

/** The columns a parsed input writes. */
const columns = (v: QuestionInput) =>
  ({ ...v, example: v.example ?? null }) as unknown as typeof theoryQuestions.$inferInsert;

/** The next free position at the end of a group. */
const nextPosition = async (kind: Kind, group: string) => {
  const { name, group: col } = KINDS[kind];
  const [r] = await raw<{ p: number }>(
    sql`select coalesce(max(position), 0)::int + 1 as p from ${sql.raw(name)} where ${sql.raw(col)} = ${group}`,
  );
  return r?.p ?? 1;
};

export async function createQuestion(kind: Kind, v: QuestionInput): Promise<number> {
  const position = await nextPosition(kind, groupOf(kind, v));
  const t = tableOf(kind);
  const [r] = await getDb()
    .insert(t)
    .values({ ...columns(v), position })
    .returning({ id: t.id });
  return r!.id;
}

export async function updateQuestion(kind: Kind, id: number, v: QuestionInput): Promise<boolean> {
  const t = tableOf(kind);
  const [cur] = await getDb().select().from(t).where(eq(t.id, id));
  if (!cur) return false;
  // Moving to another topic or lesson puts it at the end of that one.
  const group = groupOf(kind, v);
  const position = groupOf(kind, cur) === group ? cur.position : await nextPosition(kind, group);
  await getDb()
    .update(t)
    .set({ ...columns(v), position, updatedAt: sql`now()` })
    .where(eq(t.id, id));
  return true;
}

export async function deleteQuestion(kind: Kind, id: number): Promise<boolean> {
  const t = tableOf(kind);
  const r = await getDb().delete(t).where(eq(t.id, id)).returning({ id: t.id });
  return r.length > 0;
}

/** Swap a question with its neighbour in the same topic or lesson. False when it cannot move that way. */
export async function moveQuestion(kind: Kind, id: number, dir: "up" | "down"): Promise<boolean> {
  const { name: table, group: col } = KINDS[kind];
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
  const t = tableOf(kind);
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
  return {
    theory: await seedKind("theory", theory, force),
    catches: await seedKind("catches", catches, force),
  };
}

async function seedKind(
  kind: Kind,
  list: (TheoryQuestion | InterviewQuestion)[],
  force: boolean,
): Promise<number> {
  const db = getDb();
  const t = tableOf(kind);
  const [have] = await raw<{ n: number }>(
    sql`select count(*)::int as n from ${sql.raw(KINDS[kind].name)}`,
  );
  if (!force && have?.n) return 0;
  if (force) await db.delete(t);
  const next = new Map<string, number>();
  const values = list.map((row) => {
    // The file numbers its questions; the table numbers its own.
    const q = { ...row, id: undefined };
    const group = groupOf(kind, q);
    const position = (next.get(group) ?? 0) + 1;
    next.set(group, position);
    return { ...columns(q as QuestionInput), position };
  });
  if (values.length) await db.insert(t).values(values);
  return values.length;
}
