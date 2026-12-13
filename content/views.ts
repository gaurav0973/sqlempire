import "server-only";
import {
  getConcepts,
  getLesson,
  getLessonSummaries,
  getProblem,
  getSummaries,
  toPublicLesson,
  toPublicProblem,
} from "./loader";
import { getCatchesFor } from "./questions";

/**
 * What one problem or lesson looks like to a learner: the public shape (never a solution) with everything
 * shown around it. The pages and the content API both answer from here, so they cannot drift apart.
 */

const neighbours = <T extends { slug: string }>(all: T[], slug: string) => {
  const i = all.findIndex((x) => x.slug === slug);
  return { prev: all[i - 1] ?? null, next: all[i + 1] ?? null };
};

export function problemView(slug: string) {
  const problem = getProblem(slug);
  if (!problem) return undefined;
  return {
    problem: toPublicProblem(problem),
    concepts: getConcepts(problem.concepts),
    ...neighbours(getSummaries(), slug),
  };
}

export async function lessonView(slug: string) {
  const lesson = getLesson(slug);
  if (!lesson) return undefined;
  const problems = getSummaries();
  return {
    lesson: toPublicLesson(lesson),
    practice: lesson.practice.flatMap((s) => problems.filter((p) => p.slug === s)),
    interview: await getCatchesFor(slug),
    ...neighbours(getLessonSummaries(), slug),
  };
}
