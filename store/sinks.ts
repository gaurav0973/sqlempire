import type { ProblemProgress } from "./types";
import { useProgress } from "./use-progress";

/**
 * What happens to a result is the caller's business, not the play store's. A problem page records
 * attempts and solves in progress; a lesson page marks a task done. Each is a sink the play store
 * hands the outcome to, so the play store never knows which kind of page it is driving.
 */
export interface PlaySink {
  /** The editor text changed. Lessons do not keep it. */
  saveQuery?: (sql: string) => void;
  /**
   * A submission was checked. `error` means the query could not be checked at all. Returns
   * `{ first }` to celebrate a solve (`first` is true the first time), or null when there is nothing
   * to celebrate.
   */
  submitted: (r: { error: boolean; pass: boolean }) => { first: boolean } | null;
}

/** The slice of the progress module that the sinks use, so tests can pass a fake. */
export interface ProgressActions {
  problem: (slug: string) => ProblemProgress | undefined;
  saveQuery: (slug: string, query: string) => void;
  recordAttempt: (slug: string, query: string) => void;
  solve: (slug: string) => boolean;
  completeTask: (lesson: string, task: number) => void;
}

const live = (): ProgressActions => useProgress.getState();

/**
 * Problem rules: a failed or errored submission counts as an attempt (until the problem is solved),
 * and a correct one solves it. `sql` reads the editor text at the time of the submission.
 */
export function problemSink(
  slug: string,
  sql: () => string,
  progress: () => ProgressActions = live,
): PlaySink {
  return {
    saveQuery: (q) => progress().saveQuery(slug, q),
    submitted({ error, pass }) {
      const p = progress();
      if (error) {
        p.recordAttempt(slug, sql());
        return null;
      }
      const already = p.problem(slug)?.solved;
      if (!already || !pass) p.recordAttempt(slug, sql());
      return pass ? { first: p.solve(slug) } : null;
    },
  };
}

/** Lesson rules: a correct submission passes the task. Attempts are not counted. */
export function lessonSink(
  lesson: string,
  task: number,
  progress: () => ProgressActions = live,
): PlaySink {
  return {
    submitted({ error, pass }) {
      if (!error && pass) progress().completeTask(lesson, task);
      return null;
    },
  };
}
