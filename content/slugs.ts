import { loadLessons, loadProblems } from "./loader";

/** What the server needs to know about the content, without reading the content folder at request time. */
export interface KnownSlugs {
  /** Every problem slug. */
  problems: string[];
  /** Lesson slug -> how many tasks it has. */
  lessons: Record<string, number>;
}

export function computeKnownSlugs(): KnownSlugs {
  return {
    problems: loadProblems().map((p) => p.slug),
    lessons: Object.fromEntries(loadLessons().map((l) => [l.slug, l.tasks.length])),
  };
}
