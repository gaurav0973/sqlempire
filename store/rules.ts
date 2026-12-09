/** Pure game rules: XP, stars, ranks, streaks, unlocking. */
import type { LevelProgress, ProgressState } from "./types";

export const RANKS = [
  { id: "soldier", name: "Soldier", minXp: 0 },
  { id: "commander", name: "Commander", minXp: 1000 },
  { id: "general", name: "General", minXp: 2500 },
  { id: "emperor", name: "Emperor", minXp: 4200 },
] as const;
export type Rank = (typeof RANKS)[number];

export function rankFor(xp: number): { rank: Rank; next?: Rank; progress: number } {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1]!.minXp) i++;
  const rank = RANKS[i]!;
  const next = RANKS[i + 1];
  const progress = next ? (xp - rank.minXp) / (next.minXp - rank.minXp) : 1;
  return { rank, next, progress: Math.max(0, Math.min(1, progress)) };
}

/**
 * Stars: 1 for solving, +1 for using at most one hint, +1 for solving within three answer checks.
 */
export function starsFor(hintsUsed: number, attempts: number): number {
  return 1 + (hintsUsed <= 1 ? 1 : 0) + (attempts <= 3 ? 1 : 0);
}

/** XP scales with stars: 1★ = 60 %, 2★ = 80 %, 3★ = 100 % of the level's reward. */
export function xpForStars(levelXp: number, stars: number): number {
  return Math.round(levelXp * [0, 0.6, 0.8, 1][stars]!);
}

export function localDay(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function daysBetween(a: string, b: string): number {
  const pa = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const pb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((pb - pa) / 86_400_000);
}

/** Register activity today; consecutive days extend the streak, a gap resets it. */
export function touchStreak(streak: ProgressState["streak"], today = localDay()): ProgressState["streak"] {
  if (streak.lastActiveDay === today) return streak;
  const gap = streak.lastActiveDay ? daysBetween(streak.lastActiveDay, today) : Infinity;
  const current = gap === 1 ? streak.current + 1 : 1;
  return { current, best: Math.max(streak.best, current), lastActiveDay: today };
}

/** The streak as it should be displayed today (broken if a day was missed). */
export function displayStreak(streak: ProgressState["streak"], today = localDay()): number {
  if (!streak.lastActiveDay) return 0;
  return daysBetween(streak.lastActiveDay, today) <= 1 ? streak.current : 0;
}

export interface CompletionResult {
  level: LevelProgress;
  xpGained: number;
  firstClear: boolean;
  starsGained: number;
}

export function completeLevel(prev: LevelProgress | undefined, levelXp: number, now = new Date()): CompletionResult {
  const base: LevelProgress = prev ?? { completed: false, stars: 0, hintsUsed: 0, attempts: 0, xpAwarded: 0 };
  const stars = Math.max(base.stars, starsFor(base.hintsUsed, base.attempts));
  const target = xpForStars(levelXp, stars);
  const xpGained = Math.max(0, target - base.xpAwarded);
  return {
    level: {
      ...base,
      completed: true,
      stars,
      xpAwarded: base.xpAwarded + xpGained,
      completedAt: base.completedAt ?? now.toISOString(),
    },
    xpGained,
    firstClear: !base.completed,
    starsGained: stars - base.stars,
  };
}

/** A level is unlocked if it's the first, the previous one is complete, or jump-ahead is on. */
export function isUnlocked(levelId: number, state: Pick<ProgressState, "levels" | "jumpAhead">): boolean {
  if (levelId <= 1 || state.jumpAhead) return true;
  return state.levels[String(levelId - 1)]?.completed === true;
}

/** The first level not yet completed. */
export function nextLevelId(ids: number[], state: Pick<ProgressState, "levels">): number {
  return ids.find((id) => !state.levels[String(id)]?.completed) ?? ids[ids.length - 1] ?? 0;
}
