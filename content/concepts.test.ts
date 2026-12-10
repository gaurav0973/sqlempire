import { describe, expect, it } from "vitest";
import { getConcepts, loadConcepts, loadLessons, loadProblems } from "./loader";

describe("concept glossary", () => {
  it("every entry is used by at least one problem", () => {
    const used = new Set(loadProblems().flatMap((p) => p.concepts));
    const unused = [...loadConcepts().keys()].filter((n) => !used.has(n));
    expect(unused).toEqual([]);
  });

  it("resolves a problem's concepts in its order", () => {
    const p = loadProblems()[7]!;
    expect(getConcepts(p.concepts).map((c) => c.name)).toEqual(p.concepts);
  });

  it("lesson links point at real lessons", () => {
    const slugs = new Set(loadLessons().map((l) => l.slug));
    for (const c of loadConcepts().values())
      if (c.lesson) expect(slugs, c.name).toContain(c.lesson);
  });

  it("backticks are balanced in every text", () => {
    const texts = [
      ...[...loadConcepts().values()].map((c) => c.body),
      ...loadProblems().flatMap((p) => [p.task, p.hints[0], p.hints[1]]),
      ...loadLessons().flatMap((l) => [
        ...l.intro.map((s) => s.body),
        ...l.tasks.flatMap((t) => [t.prompt, t.hint ?? ""]),
      ]),
    ];
    for (const t of texts) expect((t.match(/`/g) ?? []).length % 2, t).toBe(0);
  });
});
