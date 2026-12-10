import { describe, expect, it } from "vitest";
import { loadTheory } from "./loader";
import { THEORY_TOPICS } from "./schema";

describe("theory questions", () => {
  const questions = loadTheory();

  it("cover every topic", () => {
    const covered = new Set(questions.map((q) => q.topic));
    expect(THEORY_TOPICS.map((t) => t.slug).filter((s) => !covered.has(s))).toEqual([]);
  });

  it("are all different", () => {
    const texts = questions.map((q) => q.question.toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
  });

  it("mark code with balanced backticks", () => {
    for (const q of questions)
      for (const t of [q.question, q.answer]) expect((t.match(/`/g) ?? []).length % 2, t).toBe(0);
  });

  it("use no em dashes", () => {
    for (const q of questions)
      expect(`${q.question}${q.answer}${q.example ?? ""}`, String(q.id)).not.toContain("\u2014");
  });
});
