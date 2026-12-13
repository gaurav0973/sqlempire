import { describe, expect, it } from "vitest";
import {
  LEGACY_LEARN_KEY,
  LocalProgressStore,
  MemoryProgressStore,
  STORAGE_KEY,
} from "./local-store";
import { migrate } from "./migrations";
import {
  isLessonDone,
  markSolved,
  nextStep,
  nextUnsolved,
  solvedCount,
  START,
  withTaskDone,
} from "./rules";
import { emptyProgress, PROGRESS_VERSION } from "./types";

class FakeStorage implements Storage {
  map = new Map<string, string>();
  quota = Infinity;
  broken = false;
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(k: string) {
    if (this.broken) throw new Error("SecurityError");
    return this.map.get(k) ?? null;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  setItem(k: string, v: string) {
    if (this.broken) throw new Error("SecurityError");
    if (v.length > this.quota) throw new DOMException("full", "QuotaExceededError");
    this.map.set(k, v);
  }
}

describe("LocalProgressStore", () => {
  it("round-trips progress", async () => {
    const s = new LocalProgressStore(new FakeStorage());
    const p = emptyProgress();
    p.problems["big-countries"] = {
      solved: true,
      hintsUsed: 0,
      attempts: 1,
      lastQuery: "SELECT 1",
    };
    await s.save(p);
    expect(await s.load()).toEqual(p);
    expect(s.kind).toBe("local");
  });

  it("falls back to memory when storage is unavailable", async () => {
    const st = new FakeStorage();
    st.broken = true;
    const s = new LocalProgressStore(st);
    expect(s.kind).toBe("memory");
    expect(s.degradedReason).toBeTruthy();
    const p = emptyProgress();
    p.problems.a = { solved: false, attempts: 2, hintsUsed: 0 };
    await s.save(p);
    expect((await s.load()).problems.a!.attempts).toBe(2);
  });

  it("falls back to memory when the quota is exceeded", async () => {
    const st = new FakeStorage();
    const s = new LocalProgressStore(st);
    st.quota = 10;
    const p = emptyProgress();
    p.problems.a = { solved: false, attempts: 3, hintsUsed: 0 };
    await s.save(p);
    expect(s.kind).toBe("memory");
    expect(s.degradedReason).toMatch(/full/);
    expect((await s.load()).problems.a!.attempts).toBe(3);
  });

  it("recovers from corrupt JSON", async () => {
    const st = new FakeStorage();
    st.map.set(STORAGE_KEY, "{not json");
    const s = new LocalProgressStore(st);
    expect(await s.load()).toEqual(emptyProgress());
    expect(st.map.get(`${STORAGE_KEY}:corrupt`)).toBe("{not json");
  });

  it("memory store is isolated from mutations", async () => {
    const s = new MemoryProgressStore();
    const p = emptyProgress();
    await s.save(p);
    p.problems.a = { solved: false, attempts: 4, hintsUsed: 0 };
    expect((await s.load()).problems).toEqual({});
  });
});

describe("migrate", () => {
  it("drops progress from the old levels curriculum", () => {
    const m = migrate({
      version: 2,
      xp: 300,
      levels: { "1": { completed: true } },
    });
    expect(m).toEqual(emptyProgress());
    expect(migrate({ completed: [1] })).toEqual(emptyProgress());
  });
  it("sanitises bad values", () => {
    const m = migrate({
      version: PROGRESS_VERSION,
      problems: {
        "big-countries": { solved: true, hintsUsed: 9, attempts: -2 },
        junk: "x",
        "Bad Key": { solved: true },
      },
    });
    expect(m.problems["big-countries"]).toEqual({
      solved: true,
      hintsUsed: 3,
      attempts: 0,
      lastQuery: undefined,
      solvedAt: undefined,
    });
    expect(m.problems.junk).toBeUndefined();
    expect(m.problems["Bad Key"]).toBeUndefined();
  });
  it("resets data from a newer version or garbage", () => {
    expect(migrate({ version: 99 })).toEqual(emptyProgress());
    expect(migrate("nope")).toEqual(emptyProgress());
    expect(migrate(null)).toEqual(emptyProgress());
  });
});

describe("rules", () => {
  it("marks a problem solved once, keeping the first solve time", () => {
    const first = markSolved(undefined, new Date("2026-01-01T00:00:00Z"));
    expect(first.firstSolve).toBe(true);
    expect(first.problem.solvedAt).toBe("2026-01-01T00:00:00.000Z");
    const again = markSolved(first.problem, new Date("2026-02-01T00:00:00Z"));
    expect(again.firstSolve).toBe(false);
    expect(again.problem.solvedAt).toBe("2026-01-01T00:00:00.000Z");
  });

  it("counts solved problems and finds the next unsolved one", () => {
    const st = {
      problems: {
        a: { solved: true, attempts: 1, hintsUsed: 0 },
        b: { solved: false, attempts: 2, hintsUsed: 1 },
      },
    };
    expect(solvedCount(["a", "b", "c"], st)).toBe(1);
    expect(nextUnsolved(["a", "b", "c"], st)).toBe("b");
    expect(nextUnsolved(["a"], st)).toBe("a");
  });
});

describe("lesson progress", () => {
  it("records a task once and keeps the list sorted", () => {
    let l = withTaskDone({}, "select", 2);
    l = withTaskDone(l, "select", 0);
    expect(l).toEqual({ select: [0, 2] });
    expect(withTaskDone(l, "select", 2)).toBe(l);
  });
  it("is done when every task has been passed", () => {
    expect(isLessonDone({ select: [0, 1] }, "select", 3)).toBe(false);
    expect(isLessonDone({ select: [0, 1, 2] }, "select", 3)).toBe(true);
  });
  it("adds an empty lesson list when migrating from version 3", () => {
    const m = migrate({ version: 3, problems: {} });
    expect(m).toEqual(emptyProgress());
  });
  it("drops malformed lesson data when loading", () => {
    const m = migrate({
      version: PROGRESS_VERSION,
      lessons: { select: [1, 1, -2, "x", 0], "Bad Key": [1], where: "no" },
    });
    expect(m.lessons).toEqual({ select: [0, 1] });
  });
  it("reads lesson progress saved under the old key, once", async () => {
    const st = new FakeStorage();
    st.setItem(
      LEGACY_LEARN_KEY,
      JSON.stringify({ state: { done: { select: [0, 1] } }, version: 1 }),
    );
    const store = new LocalProgressStore(st);
    expect((await store.load()).lessons).toEqual({ select: [0, 1] });
    const state = await store.load();
    await store.save({ ...state, lessons: { select: [0, 1, 2] } });
    expect((await store.load()).lessons).toEqual({ select: [0, 1, 2] });
  });
});

describe("nextStep", () => {
  const lessons = ["a", "b", "c"].map((slug) => ({ slug, title: `${slug.toUpperCase()}: more` }));
  const counts = [2, 2, 2];
  const probs = ["p1", "p2"].map((slug) => ({ slug, title: slug.toUpperCase() }));
  const solved = { solved: true, attempts: 1, hintsUsed: 0 };
  const go = (st: {
    problems?: Record<string, typeof solved>;
    lessons?: Record<string, number[]>;
  }) =>
    nextStep(lessons, counts, probs, { problems: st.problems ?? {}, lessons: st.lessons ?? {} });
  const lesson = (slug: string) => ({
    href: `/learn/${slug}`,
    label: `Continue: ${slug.toUpperCase()}`,
  });
  const problem = { href: "/problems/p2", label: "Continue: P2" };

  it("sends a new learner to the start", () => {
    expect(go({})).toEqual(START);
  });
  it("resumes a lesson that is half done before the first unfinished one", () => {
    expect(go({ lessons: { a: [0, 1], c: [0] } })).toEqual(lesson("c"));
  });
  it("goes to the first unfinished lesson when none is half done", () => {
    expect(go({ lessons: { a: [0, 1] } })).toEqual(lesson("b"));
  });
  it("goes to the next unsolved problem once every lesson is done", () => {
    const all = { a: [0, 1], b: [0, 1], c: [0, 1] };
    expect(go({ lessons: all, problems: { p1: solved } })).toEqual(problem);
  });
  it("sends a learner with only solved problems to the next unsolved one", () => {
    expect(go({ problems: { p1: solved } })).toEqual(problem);
  });
  it("goes back to the start when everything is solved", () => {
    const all = { a: [0, 1], b: [0, 1], c: [0, 1] };
    expect(go({ lessons: all, problems: { p1: solved, p2: solved } })).toEqual(START);
  });
});

describe("daily activity", () => {
  it("migrates a version 4 blob by adding an empty activity map", () => {
    const old = {
      version: 4,
      problems: { a: { solved: true, attempts: 1, hintsUsed: 0 } },
      lessons: { x: [0] },
    };
    const m = migrate(old);
    expect(m.version).toBe(PROGRESS_VERSION);
    expect(m.activity).toEqual({});
    expect(m.problems.a!.solved).toBe(true);
  });

  it("repairs bad activity entries", () => {
    const m = migrate({
      ...emptyProgress(),
      activity: {
        "2026-12-01": { attempts: 2, solves: -5, tasks: 1.9 },
        "not-a-day": { attempts: 1, solves: 0, tasks: 0 },
        "2026-12-02": { attempts: 0, solves: 0, tasks: 0 },
        "2026-12-03": "nope",
      },
    });
    expect(m.activity).toEqual({ "2026-12-01": { attempts: 2, solves: 0, tasks: 1 } });
  });
});
