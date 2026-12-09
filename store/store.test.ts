import { describe, expect, it } from "vitest";
import { LocalProgressStore, MemoryProgressStore, STORAGE_KEY } from "./local-store";
import { migrate } from "./migrations";
import { completeLevel, displayStreak, isUnlocked, nextLevelId, rankFor, starsFor, touchStreak, xpForStars } from "./rules";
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
    p.xp = 120;
    p.levels["1"] = { completed: true, stars: 3, hintsUsed: 0, attempts: 1, xpAwarded: 50, lastQuery: "SELECT 1" };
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
    p.xp = 5;
    await s.save(p);
    expect((await s.load()).xp).toBe(5);
  });

  it("falls back to memory when the quota is exceeded", async () => {
    const st = new FakeStorage();
    const s = new LocalProgressStore(st);
    st.quota = 10;
    const p = emptyProgress();
    p.xp = 9;
    await s.save(p);
    expect(s.kind).toBe("memory");
    expect(s.degradedReason).toMatch(/full/);
    expect((await s.load()).xp).toBe(9);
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
    p.xp = 999;
    expect((await s.load()).xp).toBe(0);
  });
});

describe("migrate", () => {
  it("upgrades v1 data", () => {
    const m = migrate({ version: 1, xp: 300, completed: [0, 1, 2] });
    expect(m.version).toBe(PROGRESS_VERSION);
    expect(m.xp).toBe(300);
    expect(m.levels["2"]?.completed).toBe(true);
  });
  it("treats missing version as v1", () => {
    expect(migrate({ completed: [1] }).levels["1"]?.completed).toBe(true);
  });
  it("sanitises bad values", () => {
    const m = migrate({ version: 2, xp: -5, levels: { "1": { completed: true, stars: 9 }, "2": "junk" }, settings: { theme: "neon", speed: 100 } });
    expect(m.xp).toBe(0);
    expect(m.levels["1"]?.stars).toBe(3);
    expect(m.levels["2"]).toBeUndefined();
    expect(m.settings.speed).toBe(4);
  });
  it("resets data from a newer version or garbage", () => {
    expect(migrate({ version: 99, xp: 5 })).toEqual(emptyProgress());
    expect(migrate("nope")).toEqual(emptyProgress());
    expect(migrate(null)).toEqual(emptyProgress());
  });
});

describe("rules", () => {
  it("stars and XP", () => {
    expect(starsFor(0, 1)).toBe(3);
    expect(starsFor(1, 3)).toBe(3);
    expect(starsFor(2, 3)).toBe(2);
    expect(starsFor(3, 9)).toBe(1);
    expect(xpForStars(100, 3)).toBe(100);
    expect(xpForStars(100, 1)).toBe(60);
  });

  it("awards XP once, and the difference when stars improve", () => {
    const first = completeLevel({ completed: false, stars: 0, hintsUsed: 3, attempts: 5, xpAwarded: 0 }, 100);
    expect(first).toMatchObject({ xpGained: 60, firstClear: true });
    const again = completeLevel(first.level, 100);
    expect(again.xpGained).toBe(0);
    expect(again.firstClear).toBe(false);
  });

  it("ranks", () => {
    expect(rankFor(0).rank.name).toBe("Soldier");
    expect(rankFor(1000).rank.name).toBe("Commander");
    expect(rankFor(1750).progress).toBeCloseTo(0.5);
    expect(rankFor(99999).rank.name).toBe("Emperor");
    expect(rankFor(99999).next).toBeUndefined();
  });

  it("streaks", () => {
    let s = emptyProgress().streak;
    s = touchStreak(s, "2026-01-01");
    expect(s.current).toBe(1);
    s = touchStreak(s, "2026-01-01");
    expect(s.current).toBe(1);
    s = touchStreak(s, "2026-01-02");
    expect(s.current).toBe(2);
    expect(displayStreak(s, "2026-01-03")).toBe(2);
    expect(displayStreak(s, "2026-01-04")).toBe(0);
    s = touchStreak(s, "2026-01-05");
    expect(s).toEqual({ current: 1, best: 2, lastActiveDay: "2026-01-05" });
    // month boundary
    expect(touchStreak({ current: 3, best: 3, lastActiveDay: "2026-02-28" }, "2026-03-01").current).toBe(4);
  });

  it("unlocking", () => {
    const st = { levels: { "1": { completed: true, stars: 1, hintsUsed: 0, attempts: 1, xpAwarded: 1 } }, jumpAhead: false };
    expect(isUnlocked(0, st)).toBe(true);
    expect(isUnlocked(1, st)).toBe(true);
    expect(isUnlocked(2, st)).toBe(true);
    expect(isUnlocked(3, st)).toBe(false);
    expect(isUnlocked(3, { ...st, jumpAhead: true })).toBe(true);
    expect(nextLevelId([0, 1, 2], st)).toBe(0);
  });
});
