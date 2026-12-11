import { describe, expect, it } from "vitest";
import { DeltaSchema } from "@/lib/progress-sync";
import { lessonRows, problemRows, toSnapshot } from "./mappers";

describe("db mappers", () => {
  it("turns rows into a snapshot, omitting empty fields and sorting tasks", () => {
    const snap = toSnapshot(
      [
        {
          userId: "u",
          problemSlug: "a",
          solved: true,
          solvedAt: new Date("2026-01-02T03:04:05.000Z"),
          attempts: 3,
          hintsUsed: 1,
          lastQuery: "SELECT 1",
          updatedAt: new Date(),
        },
        {
          userId: "u",
          problemSlug: "b",
          solved: false,
          solvedAt: null,
          attempts: 0,
          hintsUsed: 0,
          lastQuery: null,
          updatedAt: new Date(),
        },
      ],
      [
        { userId: "u", lessonSlug: "x", taskIndex: 2, completedAt: new Date() },
        { userId: "u", lessonSlug: "x", taskIndex: 0, completedAt: new Date() },
      ],
    );
    expect(snap.problems.a).toEqual({
      solved: true,
      attempts: 3,
      hintsUsed: 1,
      lastQuery: "SELECT 1",
      solvedAt: "2026-01-02T03:04:05.000Z",
    });
    expect(snap.problems.b).toEqual({ solved: false, attempts: 0, hintsUsed: 0 });
    expect(snap.lessons).toEqual({ x: [0, 2] });
  });

  it("builds rows that always carry the caller's user id, never one from the request", () => {
    const delta = DeltaSchema.parse({
      problems: {
        a: { solved: true, attempts: 1, hintsUsed: 0, solvedAt: "2026-01-02T03:04:05.000Z" },
      },
      lessons: [{ lesson: "x", task: 1 }],
    });
    expect(problemRows("user_1", delta)).toEqual([
      {
        userId: "user_1",
        problemSlug: "a",
        solved: true,
        solvedAt: new Date("2026-01-02T03:04:05.000Z"),
        attempts: 1,
        hintsUsed: 0,
        lastQuery: null,
      },
    ]);
    expect(lessonRows("user_1", delta)).toEqual([
      { userId: "user_1", lessonSlug: "x", taskIndex: 1 },
    ]);
  });
});
