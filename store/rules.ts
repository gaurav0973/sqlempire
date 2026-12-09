/** Pure progress rules. */
import type { ProblemProgress, ProgressState } from "./types";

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
