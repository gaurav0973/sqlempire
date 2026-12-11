import "server-only";
import { unstable_cache } from "next/cache";
import { listCatches, listTheory } from "@/db/questions";
import type { InterviewQuestion, TheoryQuestion } from "./schema";
import { getLessonSummaries, loadInterview, loadTheory } from "./loader";

/**
 * Where the site reads the theory questions and the catches. They live in the database so an admin can
 * change them from the dashboard; reads are cached and refreshed when the dashboard saves (tag
 * "questions") or after an hour. When there is no database (a build or test without DATABASE_URL) or it
 * cannot be reached, the files `content/theory.json` and `content/interview.json` stand in, so the pages
 * never go blank. Rows in the database always win: deleting every question there leaves the page empty.
 */
export const QUESTIONS_TAG = "questions";

const lessonOrder = () => getLessonSummaries().map((l) => l.slug);

const cachedTheory = unstable_cache(listTheory, ["theory-questions"], {
  tags: [QUESTIONS_TAG],
  revalidate: 3600,
});
const cachedCatches = unstable_cache(() => listCatches(lessonOrder()), ["catch-questions"], {
  tags: [QUESTIONS_TAG],
  revalidate: 3600,
});

export async function getTheory(): Promise<TheoryQuestion[]> {
  try {
    return await cachedTheory();
  } catch (e) {
    if (process.env.DATABASE_URL)
      console.error("theory questions", e instanceof Error ? e.message : e);
    return loadTheory();
  }
}

export async function getCatches(): Promise<InterviewQuestion[]> {
  try {
    return await cachedCatches();
  } catch (e) {
    if (process.env.DATABASE_URL)
      console.error("catch questions", e instanceof Error ? e.message : e);
    return loadInterview();
  }
}

/** The catches for one lesson, in order. */
export async function getCatchesFor(lesson: string): Promise<InterviewQuestion[]> {
  return (await getCatches()).filter((q) => q.lesson === lesson);
}
