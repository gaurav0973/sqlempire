/**
 * Build-time content loader. Reads the problem JSON files from disk and validates each one with Zod.
 * Runs only in Node (during `next build`, scripts and tests); an invalid file throws, which fails the
 * build.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ConceptSchema,
  LessonSchema,
  ProblemSchema,
  SECTION_IDS,
  type Concept,
  type Lesson,
  type LessonSummary,
  type Problem,
  type ProblemSummary,
  type PublicLesson,
  type PublicProblem,
  type Table,
  InterviewQuestionSchema,
  TheoryQuestionSchema,
  THEORY_TOPICS,
  type InterviewQuestion,
  type TheoryQuestion,
} from "./schema";
import type { ZodSafeParseResult } from "zod";

const PROBLEMS_DIR = join(process.cwd(), "content", "problems");
const LESSONS_DIR = join(process.cwd(), "content", "learn");
const CONCEPTS_FILE = join(process.cwd(), "content", "concepts.json");
const THEORY_FILE = join(process.cwd(), "content", "theory.json");
const INTERVIEW_FILE = join(process.cwd(), "content", "interview.json");

export class ContentError extends Error {}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new ContentError(`${path}: invalid JSON (${(e as Error).message})`);
  }
}

function formatIssues(
  file: string,
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
) {
  return (
    `${file}:\n` + issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n")
  );
}

let conceptCache: Map<string, Concept> | null = null;

/** The concept glossary, by name. A bad entry or a name used twice throws. */
export function loadConcepts(file = CONCEPTS_FILE): Map<string, Concept> {
  if (conceptCache && file === CONCEPTS_FILE) return conceptCache;
  const parsed = ConceptSchema.array().safeParse(readJson(file));
  if (!parsed.success) throw new ContentError(formatIssues("concepts.json", parsed.error.issues));
  const map = new Map<string, Concept>();
  for (const c of parsed.data) {
    if (map.has(c.name)) throw new ContentError(`concepts.json: "${c.name}" is defined twice`);
    map.set(c.name, c);
  }
  if (file === CONCEPTS_FILE) conceptCache = map;
  return map;
}

/** The glossary entries a problem lists, in its order. */
export function getConcepts(names: readonly string[]): Concept[] {
  const all = loadConcepts();
  return names.map((n) => all.get(n)!);
}

/** Tables of one file: no name twice, and every foreign key points at a table of the same file. */
function checkTables(file: string, tables: readonly Table[], errors: string[]) {
  const names = new Set(tables.map((t) => t.name.toLowerCase()));
  if (names.size !== tables.length) errors.push(`${file}: a table is defined twice`);
  for (const t of tables)
    for (const c of t.columns)
      if (c.references && !names.has(c.references.table.toLowerCase()))
        errors.push(`${file}: ${t.name}.${c.name} references missing table ${c.references.table}`);
}

/**
 * Reads a folder of numbered JSON files (`NN-slug.json`) with one schema: each must parse, be named
 * after its id and slug, have unique slugs, and the ids must run 1, 2, 3... `check` adds the rules of
 * one kind of content. Problems and lessons both load through here.
 */
function loadNumbered<T extends { id: number; slug: string }>(
  dir: string,
  schema: { safeParse: (v: unknown) => ZodSafeParseResult<T> },
  kind: string,
  check: (file: string, item: T, errors: string[]) => void,
): { items: T[]; errors: string[] } {
  const items: T[] = [];
  const errors: string[] = [];
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()) {
    const parsed = schema.safeParse(readJson(join(dir, file)));
    if (!parsed.success) {
      errors.push(formatIssues(file, parsed.error.issues));
      continue;
    }
    const item = parsed.data;
    const expected = `${String(item.id).padStart(2, "0")}-${item.slug}.json`;
    if (file !== expected) errors.push(`${file}: file name must be "${expected}"`);
    check(file, item, errors);
    items.push(item);
  }
  items.sort((a, b) => a.id - b.id);
  items.forEach((item, i) => {
    if (item.id !== i + 1)
      errors.push(`${kind} ids must run 1, 2, 3...; expected ${i + 1}, found ${item.id}`);
  });
  const slugs = new Set<string>();
  for (const item of items) {
    if (slugs.has(item.slug)) errors.push(`duplicate ${kind} slug "${item.slug}"`);
    slugs.add(item.slug);
  }
  return { items, errors };
}

let cache: Problem[] | null = null;

/** The 50 problems, in order. Any invalid file, unknown concept or out-of-order section throws. */
export function loadProblems(dir = PROBLEMS_DIR): Problem[] {
  if (cache && dir === PROBLEMS_DIR) return cache;
  const concepts = loadConcepts();
  const { items: problems, errors } = loadNumbered(
    dir,
    ProblemSchema,
    "problem",
    (file, p, errs) => {
      checkTables(file, p.tables, errs);
      for (const c of p.concepts)
        if (!concepts.has(c)) errs.push(`${file}: concept "${c}" is not in concepts.json`);
    },
  );
  let lastSection = 0;
  for (const p of problems) {
    const s = SECTION_IDS.indexOf(p.section);
    if (s < lastSection) errors.push(`problem ${p.id} (${p.section}) is out of section order`);
    lastSection = Math.max(lastSection, s);
  }
  if (errors.length) throw new ContentError(`Invalid problem content:\n${errors.join("\n")}`);
  if (dir === PROBLEMS_DIR) cache = problems;
  return problems;
}

export function getProblem(slug: string): Problem | undefined {
  return loadProblems().find((p) => p.slug === slug);
}

/** The problem without its solutions and hints: the only shape that may be sent to the browser. */
export function toPublicProblem(p: Problem): PublicProblem {
  const out: Partial<Problem> = { ...p };
  delete out.solutions;
  delete out.hints;
  return out as PublicProblem;
}

export function getPublicProblem(slug: string): PublicProblem | undefined {
  const p = getProblem(slug);
  return p && toPublicProblem(p);
}

export function toSummary(p: Problem): ProblemSummary {
  const { id, slug, title, leetcodeId, section, difficulty, concepts } = p;
  return { id, slug, title, leetcodeId, section, difficulty, concepts };
}

export function getSummaries(): ProblemSummary[] {
  return loadProblems().map(toSummary);
}

let lessonCache: Lesson[] | null = null;

/** The Learn lessons, in order. An invalid file, a bad file name or an unknown practice slug throws. */
export function loadLessons(dir = LESSONS_DIR): Lesson[] {
  if (lessonCache && dir === LESSONS_DIR) return lessonCache;
  const problemSlugs = new Set(loadProblems().map((p) => p.slug));
  const { items: lessons, errors } = loadNumbered(dir, LessonSchema, "lesson", (file, l, errs) => {
    checkTables(file, l.tables, errs);
    for (const slug of l.practice)
      if (!problemSlugs.has(slug)) errs.push(`${file}: practice problem "${slug}" does not exist`);
  });
  const slugs = new Set(lessons.map((l) => l.slug));
  for (const c of loadConcepts().values())
    if (c.lesson && !slugs.has(c.lesson))
      errors.push(`concepts.json: "${c.name}" links to missing lesson "${c.lesson}"`);
  if (errors.length) throw new ContentError(`Invalid lesson content:\n${errors.join("\n")}`);
  if (dir === LESSONS_DIR) lessonCache = lessons;
  return lessons;
}

export function getLesson(slug: string): Lesson | undefined {
  return loadLessons().find((l) => l.slug === slug);
}

/** The lesson without its task solutions: the only shape that may be sent to the browser. */
export function toPublicLesson(l: Lesson): PublicLesson {
  return {
    ...l,
    tasks: l.tasks.map((t) => {
      const out: Partial<Lesson["tasks"][number]> = { ...t };
      delete out.solution;
      return out as PublicLesson["tasks"][number];
    }),
  };
}

export function getPublicLesson(slug: string): PublicLesson | undefined {
  const l = getLesson(slug);
  return l && toPublicLesson(l);
}

/** How many tasks each lesson has, in lesson order. */
export const getTaskCounts = (): number[] => loadLessons().map((l) => l.tasks.length);

export function getLessonSummaries(): LessonSummary[] {
  return loadLessons().map(({ id, slug, title, summary, stage }) => ({
    id,
    slug,
    title,
    summary,
    stage,
  }));
}

let interviewCache: InterviewQuestion[] | null = null;

/**
 * The interview questions, in lesson order. A bad entry, an id out of sequence, an unknown lesson, a
 * lesson out of order or the same question twice throws.
 */
export function loadInterview(file = INTERVIEW_FILE): InterviewQuestion[] {
  if (interviewCache && file === INTERVIEW_FILE) return interviewCache;
  const parsed = InterviewQuestionSchema.array().safeParse(readJson(file));
  if (!parsed.success) throw new ContentError(formatIssues("interview.json", parsed.error.issues));
  const order = loadLessons().map((l) => l.slug);
  const errors: string[] = [];
  const seen = new Set<string>();
  let last = 0;
  parsed.data.forEach((q, i) => {
    if (q.id !== i + 1)
      errors.push(`question ids must run 1, 2, 3...; expected ${i + 1}, found ${q.id}`);
    const at = order.indexOf(q.lesson);
    if (at < 0) errors.push(`question ${q.id}: lesson "${q.lesson}" does not exist`);
    else if (at < last) errors.push(`question ${q.id}: "${q.lesson}" is out of lesson order`);
    else last = at;
    const key = q.question.toLowerCase();
    if (seen.has(key)) errors.push(`question ${q.id} is asked twice`);
    seen.add(key);
  });
  if (errors.length) throw new ContentError(`Invalid interview content:\n${errors.join("\n")}`);
  if (file === INTERVIEW_FILE) interviewCache = parsed.data;
  return parsed.data;
}

export function getInterviewFor(lessonSlug: string): InterviewQuestion[] {
  return loadInterview().filter((q) => q.lesson === lessonSlug);
}

let theoryCache: TheoryQuestion[] | undefined;

/** The theory questions, checked: ids run 1..n, topics follow THEORY_TOPICS in order, no repeats. */
export function loadTheory(file = THEORY_FILE): TheoryQuestion[] {
  if (theoryCache && file === THEORY_FILE) return theoryCache;
  const parsed = TheoryQuestionSchema.array().safeParse(readJson(file));
  if (!parsed.success) throw new ContentError(formatIssues("theory.json", parsed.error.issues));
  const order: string[] = THEORY_TOPICS.map((t) => t.slug);
  const errors: string[] = [];
  const seen = new Set<string>();
  let last = 0;
  parsed.data.forEach((q, i) => {
    if (q.id !== i + 1)
      errors.push(`question ids must run 1, 2, 3...; expected ${i + 1}, found ${q.id}`);
    const at = order.indexOf(q.topic);
    if (at < last) errors.push(`question ${q.id}: "${q.topic}" is out of topic order`);
    else last = at;
    const key = q.question.toLowerCase();
    if (seen.has(key)) errors.push(`question ${q.id} is asked twice`);
    seen.add(key);
  });
  if (errors.length) throw new ContentError(`Invalid theory content:\n${errors.join("\n")}`);
  if (file === THEORY_FILE) theoryCache = parsed.data;
  return parsed.data;
}
