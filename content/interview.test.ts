import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { LevelSession } from "@/engine/session";
import { loadInterview, loadLessons } from "./loader";

describe("interview questions", () => {
  const questions = loadInterview();

  it("cover every lesson", () => {
    const covered = new Set(questions.map((q) => q.lesson));
    const missing = loadLessons()
      .map((l) => l.slug)
      .filter((s) => !covered.has(s));
    expect(missing).toEqual([]);
  });

  it("are all different", () => {
    const texts = questions.map((q) => q.question.toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
  });

  it("mark code with balanced backticks", () => {
    for (const q of questions)
      for (const t of [q.question, q.answer]) expect((t.match(/`/g) ?? []).length % 2, t).toBe(0);
  });

  it("have a query as the example of a query question, where one is given", () => {
    for (const q of questions.filter((x) => x.example))
      expect(q.example, String(q.id)).toMatch(/^(SELECT|WITH|DELETE)/);
  });

  it("have examples that run on their lesson's tables", async () => {
    const SQL = await initSqlJs();
    const lessons = new Map(loadLessons().map((l) => [l.slug, l]));
    for (const q of questions.filter((x) => x.example)) {
      const lesson = lessons.get(q.lesson)!;
      const session = new LevelSession(
        SQL,
        lesson.tables,
        lesson.kind === "mutation"
          ? { kind: "mutation", checkQuery: lesson.checkQuery! }
          : { kind: "query" },
      );
      try {
        const out = session.run(q.example!);
        expect(out.ok, `question ${q.id}: ${q.example}`).toBe(true);
      } finally {
        session.close();
      }
    }
  });
});
