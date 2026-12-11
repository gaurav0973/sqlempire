import { describe, expect, it } from "vitest";
import {
  applyDelta,
  badActivity,
  dayOrToday,
  DeltaSchema,
  diffProgress,
  emptySnapshot,
  isEmptyDelta,
  mergeProgress,
  unknownContent,
  type Snapshot,
} from "./progress-sync";

const p = (over: Partial<Snapshot["problems"][string]> = {}) => ({
  solved: false,
  attempts: 0,
  hintsUsed: 0,
  ...over,
});

describe("mergeProgress", () => {
  it("never loses a solve, and takes the larger counters and the earliest solve time", () => {
    const local: Snapshot = {
      problems: { a: p({ solved: true, attempts: 2, solvedAt: "2026-02-01T00:00:00.000Z" }) },
      activity: {},
      lessons: {},
    };
    const remote: Snapshot = {
      problems: {
        a: p({ attempts: 5, hintsUsed: 2, solvedAt: "2026-01-01T00:00:00.000Z" }),
        b: p({ solved: true }),
      },
      activity: {},
      lessons: {},
    };
    const m = mergeProgress(local, remote);
    expect(m.problems.a).toEqual({
      solved: true,
      attempts: 5,
      hintsUsed: 2,
      solvedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(m.problems.b!.solved).toBe(true);
  });

  it("keeps this device's query, and falls back to the account's when there is none", () => {
    const m = mergeProgress(
      { problems: { a: p({ lastQuery: "SELECT 1" }), b: p() }, activity: {}, lessons: {} },
      {
        problems: { a: p({ lastQuery: "SELECT 2" }), b: p({ lastQuery: "SELECT 3" }) },
        activity: {},
        lessons: {},
      },
    );
    expect(m.problems.a!.lastQuery).toBe("SELECT 1");
    expect(m.problems.b!.lastQuery).toBe("SELECT 3");
  });

  it("unions lesson tasks, sorted, without duplicates", () => {
    const m = mergeProgress(
      { problems: {}, activity: {}, lessons: { select: [2, 0] } },
      { problems: {}, activity: {}, lessons: { select: [0, 1], where: [3] } },
    );
    expect(m.lessons).toEqual({ select: [0, 1, 2], where: [3] });
  });

  it("is the same whichever side is empty", () => {
    const one: Snapshot = {
      problems: { a: p({ solved: true }) },
      activity: {},
      lessons: { x: [0] },
    };
    expect(mergeProgress(one, emptySnapshot())).toEqual(one);
    expect(mergeProgress(emptySnapshot(), one)).toEqual(one);
  });
});

describe("diffProgress and applyDelta", () => {
  const synced: Snapshot = {
    problems: { a: p({ attempts: 1 }) },
    activity: {},
    lessons: { x: [0] },
  };

  it("is empty when nothing changed", () => {
    expect(isEmptyDelta(diffProgress(synced, structuredClone(synced)))).toBe(true);
  });

  it("sends only the problems that changed and the tasks that are new", () => {
    const next: Snapshot = {
      problems: { a: p({ attempts: 1 }), b: p({ solved: true }) },
      activity: {},
      lessons: { x: [0, 1], y: [0] },
    };
    const d = diffProgress(synced, next);
    expect(Object.keys(d.problems)).toEqual(["b"]);
    expect(d.lessons).toEqual([
      { lesson: "x", task: 1 },
      { lesson: "y", task: 0 },
    ]);
  });

  it("applying a diff makes the snapshot equal to the target", () => {
    const next: Snapshot = {
      problems: { a: p({ attempts: 4, lastQuery: "q" }), b: p({ solved: true }) },
      activity: {},
      lessons: { x: [0, 1], y: [0] },
    };
    expect(applyDelta(synced, diffProgress(synced, next))).toEqual(next);
  });
});

describe("request validation", () => {
  const ok = {
    problems: { "big-countries": p({ solved: true }) },
    activity: {},
    lessons: [{ lesson: "join", task: 1 }],
  };

  it("accepts a good delta and fills in missing sections", () => {
    expect(DeltaSchema.safeParse(ok).success).toBe(true);
    expect(DeltaSchema.parse({})).toEqual({ problems: {}, activity: {}, lessons: [] });
  });

  it.each([
    ["a slug with capitals", { problems: { Bad: p() } }],
    ["a slug with a path", { problems: { "../x": p() } }],
    ["hints above 3", { problems: { a: p({ hintsUsed: 4 }) } }],
    ["negative attempts", { problems: { a: p({ attempts: -1 }) } }],
    ["a query over 10 000 characters", { problems: { a: p({ lastQuery: "x".repeat(10_001) }) } }],
    ["a solve time that is not a date", { problems: { a: p({ solvedAt: "yesterday" }) } }],
    ["a task number of 50", { activity: {}, lessons: [{ lesson: "a", task: 50 }] }],
    ["unknown extra types", { problems: { a: { solved: "yes" } } }],
  ])("rejects %s", (_name, body) => {
    expect(DeltaSchema.safeParse(body).success).toBe(false);
  });

  it("rejects more than 100 problems in one request", () => {
    const many = Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`p-${i}`, p()]));
    expect(DeltaSchema.safeParse({ problems: many }).success).toBe(false);
  });

  it("checks slugs and task numbers against the content", () => {
    const known = { problems: ["big-countries"], activity: {}, lessons: { join: 3 } };
    expect(unknownContent(DeltaSchema.parse(ok), known)).toBeNull();
    expect(unknownContent(DeltaSchema.parse({ problems: { nope: p() } }), known)).toMatch(
      /unknown problem/,
    );
    expect(
      unknownContent(
        DeltaSchema.parse({ activity: {}, lessons: [{ lesson: "zzz", task: 0 }] }),
        known,
      ),
    ).toMatch(/unknown lesson/);
    expect(
      unknownContent(
        DeltaSchema.parse({ activity: {}, lessons: [{ lesson: "join", task: 3 }] }),
        known,
      ),
    ).toMatch(/no task 4/);
  });
});

describe("activity", () => {
  const day = (attempts: number, solves = 0, tasks = 0) => ({ attempts, solves, tasks });

  it("merges by taking the larger count for each field, never losing a day", () => {
    const m = mergeProgress(
      { problems: {}, lessons: {}, activity: { "2026-12-01": day(3, 0, 1), "2026-12-02": day(1) } },
      { problems: {}, lessons: {}, activity: { "2026-12-01": day(2, 1, 0), "2026-12-03": day(4) } },
    );
    expect(m.activity).toEqual({
      "2026-12-01": day(3, 1, 1),
      "2026-12-02": day(1),
      "2026-12-03": day(4),
    });
  });

  it("sends only the days that changed", () => {
    const synced: Snapshot = { problems: {}, lessons: {}, activity: { "2026-12-01": day(3) } };
    const next: Snapshot = {
      problems: {},
      lessons: {},
      activity: { "2026-12-01": day(3), "2026-12-02": day(1) },
    };
    const d = diffProgress(synced, next);
    expect(Object.keys(d.activity)).toEqual(["2026-12-02"]);
    expect(applyDelta(synced, d)).toEqual(next);
    expect(isEmptyDelta(diffProgress(next, next))).toBe(true);
  });

  it("validates the shape and rejects impossible or implausible days", () => {
    const now = new Date("2026-12-11T12:00:00Z");
    const ok = DeltaSchema.parse({ activity: { "2026-12-11": day(2), "2026-12-12": day(1) } });
    expect(badActivity(ok, now)).toBeNull(); // tomorrow is fine: a time zone can be ahead
    expect(badActivity(DeltaSchema.parse({ activity: { "2026-12-14": day(1) } }), now)).toMatch(
      /future/,
    );
    expect(badActivity(DeltaSchema.parse({ activity: { "2026-02-30": day(1) } }), now)).toMatch(
      /not a date/,
    );
    expect(badActivity(DeltaSchema.parse({ activity: { "2019-12-31": day(1) } }), now)).toMatch(
      /too long ago/,
    );
    expect(DeltaSchema.safeParse({ activity: { "12/11/2026": day(1) } }).success).toBe(false);
    expect(DeltaSchema.safeParse({ activity: { "2026-12-11": day(-1) } }).success).toBe(false);
  });
});

describe("dayOrToday", () => {
  const now = new Date("2026-12-11T12:00:00Z");
  it("keeps a plausible local day and falls back to today in UTC", () => {
    expect(dayOrToday("2026-12-12", now)).toBe("2026-12-12");
    expect(dayOrToday("2026-02-30", now)).toBe("2026-12-11");
    expect(dayOrToday("2030-01-01", now)).toBe("2026-12-11");
    expect(dayOrToday(undefined, now)).toBe("2026-12-11");
  });
});
