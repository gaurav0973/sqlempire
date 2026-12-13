/** Pure progress rules. */
import { lessonTopic } from "@/content/schema";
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

/** The activity map after one more thing happened on `day`. */
export function bumpActivity(
  activity: ProgressState["activity"],
  day: string,
  kind: keyof ProgressState["activity"][string],
): ProgressState["activity"] {
  const prev = activity[day] ?? { attempts: 0, solves: 0, tasks: 0 };
  return { ...activity, [day]: { ...prev, [kind]: prev[kind] + 1 } };
}

/** A lesson is finished when every one of its tasks has been passed. */
export const isLessonDone = (lessons: ProgressState["lessons"], slug: string, tasks: number) =>
  (lessons[slug]?.length ?? 0) >= tasks;

/** A button's destination and words. */
export interface NextStep {
  href: string;
  label: string;
}

/**
 * Where the learner should go next. A lesson that is half done comes first, then the first lesson not
 * finished. Once every lesson is done (or none was started) it is the next unsolved problem, if any
 * problem is solved yet. A learner with no progress is sent to the start.
 */
export function nextStep(
  lessons: { slug: string; title: string }[],
  taskCounts: number[],
  problems: { slug: string; title: string }[],
  state: Pick<ProgressState, "problems" | "lessons">,
): NextStep {
  const unfinished = lessons.map((l, i) => !isLessonDone(state.lessons, l.slug, taskCounts[i]!));
  const half = lessons.findIndex(
    (l, i) => unfinished[i] && (state.lessons[l.slug]?.length ?? 0) > 0,
  );
  const lesson = lessons[half >= 0 ? half : unfinished.indexOf(true)];
  if (Object.keys(state.lessons).length > 0 && lesson)
    return { href: `/learn/${lesson.slug}`, label: `Continue: ${lessonTopic(lesson)}` };
  const slugs = problems.map((p) => p.slug);
  const solved = solvedCount(slugs, state);
  const slug = nextUnsolved(slugs, state);
  if (solved > 0 && solved < slugs.length) {
    const problem = problems.find((p) => p.slug === slug)!;
    return { href: `/problems/${problem.slug}`, label: `Continue: ${problem.title}` };
  }
  return START;
}

export const START: NextStep = { href: "/learn", label: "Start learning" };
