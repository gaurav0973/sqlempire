import { describe, expect, it } from "vitest";
import {
  actionsIn,
  activeDaysIn,
  addDays,
  currentStreak,
  heatmap,
  localDay,
  longestStreak,
  monthLabels,
  recentDays,
  type Activity,
} from "./streak";

const a = (n = 1) => ({ attempts: n, solves: 0, tasks: 0 });
const days = (...ds: string[]): Activity => Object.fromEntries(ds.map((d) => [d, a()]));

describe("days", () => {
  it("formats a local date with zero padding", () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(localDay(new Date(2026, 11, 31, 0, 0))).toBe("2026-12-31");
  });

  it("adds days across month, year and leap-day boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    // daylight-saving weekends must not skip or repeat a day
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
    expect(addDays("2026-10-24", 2)).toBe("2026-10-26");
  });
});

describe("currentStreak", () => {
  const today = "2026-12-11";
  it("is 0 with no activity", () => expect(currentStreak({}, today)).toBe(0));
  it("counts consecutive days ending today", () =>
    expect(currentStreak(days("2026-12-09", "2026-12-10", today), today)).toBe(3));
  it("is still alive when only yesterday has activity", () =>
    expect(currentStreak(days("2026-12-09", "2026-12-10"), today)).toBe(2));
  it("is broken after a missed day", () =>
    expect(currentStreak(days("2026-12-08", "2026-12-09"), today)).toBe(0));
  it("stops at a gap", () =>
    expect(currentStreak(days("2026-12-07", "2026-12-10", today), today)).toBe(2));
  it("ignores days with all-zero counts", () => {
    const act: Activity = { [today]: { attempts: 0, solves: 0, tasks: 0 } };
    expect(currentStreak(act, today)).toBe(0);
  });
});

describe("longestStreak and activeDaysIn", () => {
  const act = days("2026-01-01", "2026-01-02", "2026-01-03", "2026-02-10", "2026-02-11");
  it("finds the longest run", () => expect(longestStreak(act)).toBe(3));
  it("is 0 when empty and 1 for a single day", () => {
    expect(longestStreak({})).toBe(0);
    expect(longestStreak(days("2026-05-05"))).toBe(1);
  });
  it("counts active days inside the window only", () => {
    expect(activeDaysIn(act, "2026-02-11", 3)).toBe(2);
    expect(activeDaysIn(act, "2026-02-11", 365)).toBe(5);
  });
});

describe("heatmap", () => {
  const today = "2026-12-11"; // a Friday
  it("has the requested weeks of seven days, Sunday first, ending with today", () => {
    const cols = heatmap({}, today, 53);
    expect(cols).toHaveLength(53);
    expect(cols.every((c) => c.length === 7)).toBe(true);
    const last = cols[52]!;
    expect(last[0]!.day).toBe("2026-12-06"); // Sunday of today's week
    expect(last[5]!.day).toBe(today);
    expect(last[6]).toBeNull(); // Saturday is still in the future
  });

  it("sets levels from the day's total", () => {
    const act: Activity = {
      [today]: { attempts: 1, solves: 1, tasks: 0 },
      "2026-12-10": { attempts: 10, solves: 0, tasks: 0 },
    };
    const cells = heatmap(act, today).flat().filter(Boolean);
    expect(cells.find((c) => c!.day === today)!.level).toBe(1);
    expect(cells.find((c) => c!.day === "2026-12-10")!.level).toBe(4);
    expect(cells.find((c) => c!.day === "2026-12-09")!.level).toBe(0);
  });

  it("labels each month once, at the column where it starts", () => {
    const labels = monthLabels(heatmap({}, today, 53)).filter(Boolean);
    expect(labels).toHaveLength(new Set(labels).size + (labels[0] === labels.at(-1) ? 1 : 0));
    expect(labels.at(-1)).toBe("Dec");
  });
});

describe("recentDays", () => {
  it("lists active days newest first and skips empty ones", () => {
    const act = days("2026-03-10", "2026-03-08", "2026-03-01");
    expect(recentDays(act, "2026-03-10").map((r) => r.day)).toEqual([
      "2026-03-10",
      "2026-03-08",
      "2026-03-01",
    ]);
  });

  it("respects the limit and the look-back window", () => {
    const act = days("2026-03-10", "2026-03-09", "2026-03-08", "2026-01-01");
    expect(recentDays(act, "2026-03-10", 2).map((r) => r.day)).toEqual([
      "2026-03-10",
      "2026-03-09",
    ]);
    expect(recentDays(act, "2026-03-10", 10, 30).some((r) => r.day === "2026-01-01")).toBe(false);
  });

  it("is empty when nothing happened", () => {
    expect(recentDays({}, "2026-03-10")).toEqual([]);
  });
});

describe("actionsIn", () => {
  it("adds up the days inside the window only", () => {
    const act: Activity = {
      "2026-03-10": a(2),
      "2026-03-08": a(3),
      "2026-03-01": a(10),
    };
    expect(actionsIn(act, "2026-03-10", 3)).toBe(5);
    expect(actionsIn(act, "2026-03-10", 10)).toBe(15);
    expect(actionsIn({}, "2026-03-10", 365)).toBe(0);
  });
  it("ignores days after today", () => {
    expect(actionsIn({ "2026-03-12": a(4) }, "2026-03-10", 365)).toBe(0);
  });
});
