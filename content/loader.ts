/**
 * Build-time content loader. Reads the problem JSON files from disk and validates each one with Zod.
 * Runs only in Node (during `next build`, scripts and tests); an invalid file throws, which fails the
 * build.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ProblemSchema, SECTION_IDS, type Problem, type ProblemSummary } from "./schema";

const PROBLEMS_DIR = join(process.cwd(), "content", "problems");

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

let cache: Problem[] | null = null;

export function loadProblems(dir = PROBLEMS_DIR): Problem[] {
  if (cache && dir === PROBLEMS_DIR) return cache;
  const problems: Problem[] = [];
  const errors: string[] = [];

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
