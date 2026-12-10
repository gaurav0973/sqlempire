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
} from "./schema";

const PROBLEMS_DIR = join(process.cwd(), "content", "problems");
const LESSONS_DIR = join(process.cwd(), "content", "learn");
const CONCEPTS_FILE = join(process.cwd(), "content", "concepts.json");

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

let cache: Problem[] | null = null;

export function loadProblems(dir = PROBLEMS_DIR): Problem[] {
  if (cache && dir === PROBLEMS_DIR) return cache;
  const problems: Problem[] = [];
  const errors: string[] = [];
  const concepts = loadConcepts();

  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()) {
    const parsed = ProblemSchema.safeParse(readJson(join(dir, file)));
    if (!parsed.success) {
      errors.push(formatIssues(file, parsed.error.issues));
      continue;
    }
    const p = parsed.data;
    const expected = `${String(p.id).padStart(2, "0")}-${p.slug}.json`;
    if (file !== expected) errors.push(`${file}: file name must be "${expected}"`);

    const names = new Set(p.tables.map((t) => t.name.toLowerCase()));
    if (names.size !== p.tables.length) errors.push(`${file}: a table is defined twice`);
    for (const t of p.tables)
      for (const c of t.columns)
        if (c.references && !names.has(c.references.table.toLowerCase()))
          errors.push(
            `${file}: ${t.name}.${c.name} references missing table ${c.references.table}`,
          );
    for (const c of p.concepts)
      if (!concepts.has(c)) errors.push(`${file}: concept "${c}" is not in concepts.json`);
    problems.push(p);
  }

  problems.sort((a, b) => a.id - b.id);
  problems.forEach((p, i) => {
    if (p.id !== i + 1)
      errors.push(`problem ids must run 1, 2, 3...; expected ${i + 1}, found ${p.id}`);
  });
  const slugs = new Set<string>();
  for (const p of problems) {
    if (slugs.has(p.slug)) errors.push(`duplicate slug "${p.slug}"`);
    slugs.add(p.slug);
  }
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
  const lessons: Lesson[] = [];
  const errors: string[] = [];
  const problemSlugs = new Set(loadProblems().map((p) => p.slug));

  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()) {
    const parsed = LessonSchema.safeParse(readJson(join(dir, file)));
    if (!parsed.success) {
      errors.push(formatIssues(file, parsed.error.issues));
      continue;
    }
    const l = parsed.data;
    const expected = `${String(l.id).padStart(2, "0")}-${l.slug}.json`;
    if (file !== expected) errors.push(`${file}: file name must be "${expected}"`);
    const names = new Set(l.tables.map((t) => t.name.toLowerCase()));
    if (names.size !== l.tables.length) errors.push(`${file}: a table is defined twice`);
    for (const slug of l.practice)
      if (!problemSlugs.has(slug))
        errors.push(`${file}: practice problem "${slug}" does not exist`);
    lessons.push(l);
  }

  lessons.sort((a, b) => a.id - b.id);
  lessons.forEach((l, i) => {
    if (l.id !== i + 1)
      errors.push(`lesson ids must run 1, 2, 3...; expected ${i + 1}, found ${l.id}`);
  });
  const slugs = new Set<string>();
  for (const l of lessons) {
    if (slugs.has(l.slug)) errors.push(`duplicate lesson slug "${l.slug}"`);
    slugs.add(l.slug);
  }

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

export function getLessonSummaries(): LessonSummary[] {
  return loadLessons().map(({ id, slug, title, summary }) => ({ id, slug, title, summary }));
}
