import { describe, expect, it } from "vitest";
import { emptyProgress } from "@/store/types";
import { badgesFor, nextBadge, statsFor, withSaved, type ProblemInfo } from "./gamify";

const problems: ProblemInfo[] = [
  { slug: "a", difficulty: "easy", section: "s1" },
  { slug: "b", difficulty: "medium", section: "s1" },
  { slug: "c", difficulty: "hard", section: "s2" },
];
const solved = (hintsUsed = 0) => ({ solved: true, attempts: 1, hintsUsed });
const day = (n = 1) => ({ attempts: n, solves: 0, tasks: 0 });

describe("statsFor and badges", () => {
  const state = {
    ...emptyProgress(),
    problems: { a: solved(0), b: solved(0), c: solved(3) },
    lessons: { l1: [0, 1] },
    activity: { "2026-03-01": day(2), "2026-03-02": day(1), "2026-03-03": day(1) },
  };
  const s = statsFor(problems, ["l1"], [2], state, "2026-03-03");

  it("counts solves, hard solves, hint-free solves and cleared sections", () => {
    expect(s).toMatchObject({ solved: 3, hard: 1, noHint: 2, sectionsCleared: 2, sections: 2 });
  });
  it("counts lessons and streaks", () => {
    expect(s).toMatchObject({
      lessonsDone: 1,
      tasks: 2,
      bestStreak: 3,
      activeDays: 3,
      attempts: 6,
    });
  });
  it("earns the badges its numbers reach and shows progress on the rest", () => {
    const b = Object.fromEntries(badgesFor(s).map((x) => [x.id, x]));
    expect(b["first-solve"]!.earned).toBe(true);
    expect(b["hard"]!.earned).toBe(true);
    expect(b["sweep"]!.earned).toBe(true);
    expect(b["streak3"]!.earned).toBe(true);
    expect(b["streak7"]).toMatchObject({ earned: false, value: 3, max: 7 });
    expect(b["ten"]).toMatchObject({ earned: false, value: 3, max: 10 });
  });
  it("earns nothing from an empty start", () => {
    const e = statsFor(problems, ["l1"], [2], emptyProgress(), "2026-03-03");
    expect(badgesFor(e).some((x) => x.earned)).toBe(false);
  });
});

describe("withSaved", () => {
  it("keeps a saved badge earned, with its date, even when progress no longer earns it", () => {
    const empty = statsFor([], [], [], emptyProgress(), "2026-12-11");
    const badges = withSaved(
      badgesFor(empty),
      new Map([["first-solve", "2026-12-01T10:00:00.000Z"]]),
    );
    const first = badges.find((b) => b.id === "first-solve")!;
    expect(first).toMatchObject({
      earned: true,
      value: first.max,
      earnedAt: "2026-12-01T10:00:00.000Z",
    });
    expect(badges.find((b) => b.id === "ten")!.earned).toBe(false);
  });
});

describe("nextBadge", () => {
  it("picks the locked badge with the highest share done", () => {
    const e = statsFor(problems, ["l1"], [2], emptyProgress(), "2026-03-03");
    expect(nextBadge(badgesFor({ ...e, solved: 8 }))?.id).toBe("ten");
  });
  it("is undefined when every badge is earned", () => {
    const all = badgesFor({
      solved: 50,
      hard: 1,
      noHint: 10,
      sectionsCleared: 7,
      sections: 7,
      lessonsDone: 19,
      lessons: 19,
      tasks: 99,
      bestStreak: 40,
      activeDays: 40,
      attempts: 500,
      actions: 500,
    });
    expect(nextBadge(all)).toBeUndefined();
  });
});
