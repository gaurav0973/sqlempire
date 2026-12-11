/**
 * Streaks and the activity graph, from one number per day. Days are plain "YYYY-MM-DD" strings in the
 * learner's own time zone, so "today" and "yesterday" mean what they mean to them. All date arithmetic
 * goes through UTC, so daylight saving never skips or repeats a day.
 */
import type { DayActivity } from "@/store/types";

export type Activity = Record<string, DayActivity>;

const DAY_MS = 86_400_000;
const parse = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
};
const format = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The learner's local calendar day, e.g. "2026-12-11". */
export function localDay(date: Date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

export const addDays = (day: string, n: number) => format(parse(day) + n * DAY_MS);

/** 0 = Sunday ... 6 = Saturday. */
const weekday = (day: string) => new Date(parse(day)).getUTCDay();

/** How much happened on a day: submissions, solves and lesson tasks together. */
export const dayTotal = (a: DayActivity | undefined) => (a ? a.attempts + a.solves + a.tasks : 0);

const isActive = (activity: Activity, day: string) => dayTotal(activity[day]) > 0;

/**
 * Days in a row with activity, counting back from today. If today has nothing yet, yesterday still counts
 * (the streak is alive until the day ends), so opening the site in the morning does not show 0.
 */
export function currentStreak(activity: Activity, today: string): number {
  let day = isActive(activity, today) ? today : addDays(today, -1);
  let n = 0;
  while (isActive(activity, day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** The longest run of consecutive active days ever. */
export function longestStreak(activity: Activity): number {
  const days = Object.keys(activity)
    .filter((d) => isActive(activity, d))
    .sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Active days in the `days` days up to and including today. */
export function activeDaysIn(activity: Activity, today: string, days: number): number {
  let n = 0;
  for (let i = 0; i < days; i++) if (isActive(activity, addDays(today, -i))) n++;
  return n;
}

export interface HeatCell {
  day: string;
  /** What happened, for the tooltip. */
  total: number;
  /** 0 (nothing) to 4 (a lot), for the colour. */
  level: 0 | 1 | 2 | 3 | 4;
}

/**
 * The graph: `weeks` columns of 7 days (Sunday on top), the last column ending with today. Cells after
 * today are null. Levels come from fixed steps so the same effort always looks the same.
 */
export function heatmap(activity: Activity, today: string, weeks = 53): (HeatCell | null)[][] {
  const lastSunday = addDays(today, -weekday(today));
  const first = addDays(lastSunday, -(weeks - 1) * 7);
  const level = (n: number): HeatCell["level"] =>
    n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4;
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(first, w * 7 + d);
      if (day > today) return null;
      const total = dayTotal(activity[day]);
      return { day, total, level: level(total) };
    }),
  );
}

/** The month name over each week column where a new month starts, for the graph's header. */
export function monthLabels(columns: (HeatCell | null)[][]): (string | null)[] {
  const names = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  let last = -1;
  return columns.map((col) => {
    const cell = col.find(Boolean);
    if (!cell) return null;
    const month = Number(cell.day.slice(5, 7)) - 1;
    if (month === last) return null;
    last = month;
    return names[month]!;
  });
}

/** The most recent days that have any activity, newest first, looking back `within` days from today. */
export function recentDays(
  activity: Activity,
  today: string,
  limit = 5,
  within = 30,
): { day: string; activity: DayActivity }[] {
  const out: { day: string; activity: DayActivity }[] = [];
  for (let i = 0; i < within && out.length < limit; i++) {
    const day = addDays(today, -i);
    const a = activity[day];
    if (a && dayTotal(a) > 0) out.push({ day, activity: a });
  }
  return out;
}

/** Total actions (submissions, solves, lesson tasks) in the last `days` days, counting today. */
export function actionsIn(activity: Activity, today: string, days: number): number {
  const from = addDays(today, -(days - 1));
  return Object.entries(activity).reduce(
    (n, [day, a]) => (day >= from && day <= today ? n + dayTotal(a) : n),
    0,
  );
}
