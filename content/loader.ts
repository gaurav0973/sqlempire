/**
 * Build-time content loader. Reads level + dataset JSON from disk, validates every file with Zod and
 * resolves dataset references. Runs only in Node (during `next build`, scripts and tests); an invalid
 * level file throws, which fails the build.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DatasetSchema,
  LevelSchema,
  TERRITORY_IDS,
  type Dataset,
  type Level,
  type LevelSummary,
  type Table,
} from "./schema";

const CONTENT_DIR = join(process.cwd(), "content");

export class ContentError extends Error {}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new ContentError(`${path}: invalid JSON (${(e as Error).message})`);
  }
}

function formatIssues(file: string, issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
  return `${file}:\n` + issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
}

let datasetsCache: Map<string, Dataset> | null = null;
let levelsCache: Level[] | null = null;

export function loadDatasets(dir = join(CONTENT_DIR, "datasets")): Map<string, Dataset> {
  if (datasetsCache && dir === join(CONTENT_DIR, "datasets")) return datasetsCache;
  const map = new Map<string, Dataset>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const parsed = DatasetSchema.safeParse(readJson(join(dir, file)));
    if (!parsed.success) throw new ContentError(formatIssues(file, parsed.error.issues));
    if (`${parsed.data.id}.json` !== file)
      throw new ContentError(`${file}: dataset id "${parsed.data.id}" must match the file name`);
    map.set(parsed.data.id, parsed.data);
  }
  datasetsCache = map;
  return map;
}

export function loadLevels(dir = join(CONTENT_DIR, "levels")): Level[] {
  if (levelsCache && dir === join(CONTENT_DIR, "levels")) return levelsCache;
  const datasets = loadDatasets();
  const levels: Level[] = [];
  const errors: string[] = [];

  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const parsed = LevelSchema.safeParse(readJson(join(dir, file)));
    if (!parsed.success) {
      errors.push(formatIssues(file, parsed.error.issues));
      continue;
    }
    const { database, ...rest } = parsed.data;
    const expectedPrefix = String(rest.id).padStart(2, "0") + "-";
    if (!file.startsWith(expectedPrefix))
      errors.push(`${file}: file name must start with "${expectedPrefix}" (level id ${rest.id})`);

    const tables: Table[] = [];
    for (const inc of database.include) {
      const ds = datasets.get(inc.dataset);
      if (!ds) {
        errors.push(`${file}: unknown dataset "${inc.dataset}"`);
        continue;
      }
      for (const name of inc.tables) {
        const t = ds.tables.find((x) => x.name === name);
        if (!t) errors.push(`${file}: dataset "${inc.dataset}" has no table "${name}"`);
        else tables.push(t);
      }
    }
    tables.push(...database.tables);
    const seen = new Set<string>();
    for (const t of tables) {
      if (seen.has(t.name)) errors.push(`${file}: table "${t.name}" defined twice`);
      seen.add(t.name);
    }
    // A level may include only some tables of a dataset: drop foreign keys pointing outside it,
    // so the schema viewer never shows a relationship to a table the learner can't query.
    const resolved = tables.map((t) => ({
      ...t,
      columns: t.columns.map((c) => {
        if (!c.references || seen.has(c.references.table)) return c;
        if (database.tables.includes(t))
          errors.push(`${file}: ${t.name}.${c.name} references missing table ${c.references.table}`);
        const { references: _drop, ...rest } = c;
        void _drop;
        return rest;
      }),
    }));
    levels.push({ ...rest, tables: resolved });
  }

  levels.sort((a, b) => a.id - b.id);
  levels.forEach((l, i) => {
    if (l.id !== i) errors.push(`level ids must be contiguous from 0; expected ${i}, found ${l.id}`);
  });
  const slugs = new Set<string>();
  for (const l of levels) {
    if (slugs.has(l.slug)) errors.push(`duplicate slug "${l.slug}"`);
    slugs.add(l.slug);
  }
  // Territories must appear in campaign order.
  let lastT = 0;
  for (const l of levels) {
    const t = TERRITORY_IDS.indexOf(l.territory);
    if (t < lastT) errors.push(`level ${l.id} (${l.territory}) is out of territory order`);
    lastT = Math.max(lastT, t);
  }

  if (errors.length) throw new ContentError(`Invalid level content:\n${errors.join("\n")}`);
  levelsCache = levels;
  return levels;
}

export function getLevel(id: number): Level | undefined {
  return loadLevels().find((l) => l.id === id);
}

export function toSummary(l: Level): LevelSummary {
  return {
    id: l.id,
    slug: l.slug,
    title: l.title,
    territory: l.territory,
    difficulty: l.difficulty,
    xp: l.xp,
    concepts: l.concepts,
    kind: l.kind,
  };
}

export function getSummaries(): LevelSummary[] {
  return loadLevels().map(toSummary);
}
