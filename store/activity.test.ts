import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryProgressStore } from "./local-store";
import { emptyProgress } from "./types";
import { useProgress } from "./use-progress";

const DAY = "2026-12-11";

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 11, 10, 0)); // local time, so the day is 2026-12-11 anywhere
  useProgress.setState({ state: emptyProgress(), hydrated: false, backend: null });
  await useProgress.getState().hydrate(new MemoryProgressStore());
});
afterEach(() => vi.useRealTimers());

const today = () => useProgress.getState().state.activity[DAY];

describe("activity bookkeeping", () => {
  it("counts every submission, right or wrong, on the learner's local day", () => {
    const p = useProgress.getState();
    p.recordAttempt("a", "SELECT 1");
    p.recordAttempt("a", "SELECT 2");
    expect(today()).toEqual({ attempts: 2, solves: 0, tasks: 0 });
  });

  it("counts a first solve once, and not a repeat", () => {
    const p = useProgress.getState();
    expect(p.solve("a")).toBe(true);
    expect(p.solve("a")).toBe(false);
    expect(today()!.solves).toBe(1);
  });

  it("counts a lesson task once, and not when it is passed again", () => {
    const p = useProgress.getState();
    p.completeTask("select", 0);
    p.completeTask("select", 0);
    p.completeTask("select", 1);
    expect(today()!.tasks).toBe(2);
  });

  it("starts a new entry on the next day", () => {
    useProgress.getState().recordAttempt("a", "q");
    vi.setSystemTime(new Date(2026, 11, 12, 9, 0));
    useProgress.getState().recordAttempt("a", "q");
    const act = useProgress.getState().state.activity;
    expect(Object.keys(act).sort()).toEqual([DAY, "2026-12-12"]);
  });
});
