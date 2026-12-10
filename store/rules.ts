/** Pure progress rules. */
import type { ProblemProgress, ProgressState } from "./types";

/** The most hints a problem has. */
export const MAX_HINTS = 3;

export const blankProgress = (): ProblemProgress => ({ solved: false, attempts: 0, hintsUsed: 0 });

export function markSolved(
  prev: ProblemProgress | undefined,
  now = new Date(),
): { problem: ProblemProgress; firstSolve: boolean } {
  const base = prev ?? blankProgress();
  return {
    problem: { ...base, solved: true, solvedAt: base.solvedAt ?? now.toISOString() },
    firstSolve: !base.solved,
  };
}

/** How many of the given slugs are solved. */
export function solvedCount(slugs: string[], state: Pick<ProgressState, "problems">): number {
  return slugs.filter((s) => state.problems[s]?.solved).length;
}

/** The first unsolved problem, or the last one when everything is solved. */
export function nextUnsolved(
  slugs: string[],
  state: Pick<ProgressState, "problems">,
): string | undefined {
  return slugs.find((s) => !state.problems[s]?.solved) ?? slugs[slugs.length - 1];
}

/** The state after a lesson task is passed (the same state when it was already passed). */
export function withTaskDone(
  lessons: ProgressState["lessons"],
  lesson: string,
  task: number,
): ProgressState["lessons"] {
  const have = lessons[lesson] ?? [];
  return have.includes(task)
    ? lessons
    : { ...lessons, [lesson]: [...have, task].sort((a, b) => a - b) };
}

/** A lesson is finished when every one of its tasks has been passed. */
export const isLessonDone = (lessons: ProgressState["lessons"], slug: string, tasks: number) =>
  (lessons[slug]?.length ?? 0) >= tasks;
