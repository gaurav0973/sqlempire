import type { ProgressState } from "@/store/types";
import { activeDaysIn, dayTotal, longestStreak } from "./streak";
import { isLessonDone } from "@/store/rules";

/**
 * Badges for the profile page, worked out from the progress a learner already has (solves, lesson tasks,
 * daily activity). The server (GET /api/profile) saves each badge the first time it is earned, with the
 * date, so a badge is never taken away later; withSaved puts the two together.
 */

export interface ProblemInfo {
  slug: string;
  difficulty: "easy" | "medium" | "hard";
  section: string;
}

export interface Stats {
  solved: number;
  hard: number;
  noHint: number;
  sectionsCleared: number;
  sections: number;
  lessonsDone: number;
  lessons: number;
  tasks: number;
  bestStreak: number;
  activeDays: number;
  attempts: number;
  actions: number;
}

export function statsFor(
  problems: ProblemInfo[],
  lessonSlugs: string[],
  taskCounts: number[],
  state: Pick<ProgressState, "problems" | "lessons" | "activity">,
  today: string,
): Stats {
  const done = problems.filter((p) => state.problems[p.slug]?.solved);
  const sectionIds = [...new Set(problems.map((p) => p.section))];
  const cleared = sectionIds.filter((s) =>
    problems.filter((p) => p.section === s).every((p) => state.problems[p.slug]?.solved),
  );
  const lessonsDone = lessonSlugs.filter((slug, i) =>
    isLessonDone(state.lessons, slug, taskCounts[i]!),
  ).length;
  const days = Object.values(state.activity);
  return {
    solved: done.length,
    hard: done.filter((p) => p.difficulty === "hard").length,
    noHint: done.filter((p) => state.problems[p.slug]!.hintsUsed === 0).length,
    sectionsCleared: cleared.length,
    sections: sectionIds.length,
    lessonsDone,
    lessons: lessonSlugs.length,
    tasks: lessonSlugs.reduce((n, s) => n + (state.lessons[s]?.length ?? 0), 0),
    bestStreak: longestStreak(state.activity),
    activeDays: activeDaysIn(state.activity, today, 365),
    // Submissions are on each problem as well as in the daily log; take the larger so older progress counts.
    attempts: Math.max(
      days.reduce((n, a) => n + a.attempts, 0),
      Object.values(state.problems).reduce((n, p) => n + p.attempts + (p.solved ? 1 : 0), 0),
    ),
    actions: days.reduce((n, a) => n + dayTotal(a), 0),
  };
}

export type BadgeIcon = "run" | "check" | "star" | "key" | "bulb" | "scroll" | "flame";

export interface Badge {
  id: string;
  name: string;
  hint: string;
  icon: BadgeIcon;
  value: number;
  max: number;
  earned: boolean;
  /** When it was first earned (ISO time), once the server has saved it. */
  earnedAt?: string;
}

const badge = (
  id: string,
  name: string,
  hint: string,
  icon: BadgeIcon,
  value: number,
  max: number,
): Badge => ({ id, name, hint, icon, value: Math.min(value, max), max, earned: value >= max });

export function badgesFor(s: Stats): Badge[] {
  return [
    badge("first-run", "First run", "Submit your first query", "run", s.attempts, 1),
    badge("first-solve", "First solve", "Solve a problem", "check", s.solved, 1),
    badge("ten", "Ten down", "Solve 10 problems", "star", s.solved, 10),
    badge("twenty-five", "Halfway", "Solve 25 problems", "star", s.solved, 25),
    badge("fifty", "Top 50 done", "Solve all 50 problems", "star", s.solved, 50),
    badge("hard", "Hard mode", "Solve a hard problem", "key", s.hard, 1),
    badge("clear-head", "Clear head", "Solve 10 problems without a hint", "bulb", s.noHint, 10),
    badge(
      "section",
      "Section clear",
      "Finish every problem in a section",
      "check",
      s.sectionsCleared,
      1,
    ),
    badge("sweep", "Full sweep", "Finish every section", "star", s.sectionsCleared, s.sections),
    badge("lesson", "Lesson done", "Finish a whole lesson", "scroll", s.lessonsDone, 1),
    badge("graduate", "Graduate", "Finish all the lessons", "scroll", s.lessonsDone, s.lessons),
    badge("tasks", "Task machine", "Pass 50 lesson tasks", "scroll", s.tasks, 50),
    badge("streak3", "Three in a row", "A 3-day streak", "flame", s.bestStreak, 3),
    badge("streak7", "A full week", "A 7-day streak", "flame", s.bestStreak, 7),
    badge("streak30", "Habit formed", "A 30-day streak", "flame", s.bestStreak, 30),
    badge("hundred", "Hundred actions", "100 submissions, solves and tasks", "run", s.actions, 100),
  ];
}

/**
 * The badges with the ones already saved for the learner: a saved badge stays earned, with its date,
 * even if the progress behind it is no longer there or the rule has changed.
 */
export function withSaved(badges: Badge[], saved: ReadonlyMap<string, string>): Badge[] {
  return badges.map((b) => {
    const at = saved.get(b.id);
    return at ? { ...b, earned: true, value: b.max, earnedAt: at } : b;
  });
}

/** The locked badge you are closest to, for a "next badge" nudge; undefined when everything is earned. */
export function nextBadge(badges: Badge[]): Badge | undefined {
  return badges
    .filter((b) => !b.earned)
    .reduce<Badge | undefined>(
      (best, b) => (!best || b.value / b.max > best.value / best.max ? b : best),
      undefined,
    );
}
