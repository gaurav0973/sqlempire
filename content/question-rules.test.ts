import { describe, expect, it } from "vitest";
import { CatchInput, TheoryInput, parseQuestion, sortCatches, sortTheory } from "./question-rules";

const ok = {
  topic: "keys",
  question: "What is a primary key?",
  answer: "A column that identifies each row, and is never null or repeated.",
};

describe("TheoryInput", () => {
  it("accepts a good question and trims it", () => {
    const r = TheoryInput.parse({ ...ok, question: "  What is a primary key?  ", example: "  " });
    expect(r.question).toBe("What is a primary key?");
    expect(r.example).toBeNull();
  });
  it("refuses an unknown topic, a short question and an open backtick", () => {
    expect(TheoryInput.safeParse({ ...ok, topic: "nope" }).success).toBe(false);
    expect(TheoryInput.safeParse({ ...ok, question: "Why?" }).success).toBe(false);
    expect(TheoryInput.safeParse({ ...ok, answer: "Use `NOT NULL for it, always." }).success).toBe(
      false,
    );
  });
  it("refuses an em dash", () => {
    expect(
      TheoryInput.safeParse({ ...ok, answer: "A key \u2014 a column that identifies rows." })
        .success,
    ).toBe(false);
  });
});

describe("CatchInput", () => {
  const c = {
    lesson: "select",
    kind: "query",
    question: "Show every pet's name.",
    answer: "Select the name column from Pets.",
  };
  it("accepts a query example that starts with SELECT, WITH or DELETE", () => {
    expect(CatchInput.safeParse({ ...c, example: "SELECT name FROM Pets;" }).success).toBe(true);
    expect(
      CatchInput.safeParse({ ...c, example: "WITH x AS (SELECT 1) SELECT * FROM x" }).success,
    ).toBe(true);
  });
  it("refuses an example that is not a query, and an unknown kind", () => {
    expect(CatchInput.safeParse({ ...c, example: "name from Pets" }).success).toBe(false);
    expect(CatchInput.safeParse({ ...c, kind: "riddle" }).success).toBe(false);
  });
  it("works without an example", () => {
    expect(CatchInput.parse(c).example).toBeUndefined();
  });
});

describe("ordering", () => {
  it("puts theory in topic order, then position", () => {
    const rows = [
      { id: 3, topic: "keys", position: 2 },
      { id: 2, topic: "keys", position: 1 },
      { id: 9, topic: "basics", position: 50 },
    ];
    expect(sortTheory(rows).map((r) => r.id)).toEqual([9, 2, 3]);
  });
  it("puts catches in lesson order, then position, and unknown lessons last", () => {
    const rows = [
      { id: 1, lesson: "where", position: 1 },
      { id: 2, lesson: "ghost", position: 1 },
      { id: 3, lesson: "select", position: 2 },
      { id: 4, lesson: "select", position: 1 },
    ];
    expect(sortCatches(rows, ["select", "where"]).map((r) => r.id)).toEqual([4, 3, 1, 2]);
  });
});

describe("parseQuestion", () => {
  const catchQ = {
    lesson: "select",
    kind: "trap",
    question: "Does SELECT change the table?",
    answer: "No. It only reads rows and returns a new result.",
  };
  it("picks the rules by kind", () => {
    expect(parseQuestion("theory", ok, []).ok).toBe(true);
    expect(parseQuestion("catches", catchQ, ["select"]).ok).toBe(true);
    expect(parseQuestion("catches", ok, ["select"]).ok).toBe(false);
  });
  it("refuses a catch for a lesson that does not exist", () => {
    expect(parseQuestion("catches", catchQ, ["joins"])).toEqual({
      ok: false,
      problems: ["There is no such lesson."],
    });
  });
});
