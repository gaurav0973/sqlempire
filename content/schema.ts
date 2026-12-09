import { z } from "zod";

/** The seven territories, in campaign order. */
export const TERRITORY_IDS = [
  "select",
  "joins",
  "aggregates",
  "grouping",
  "advanced",
  "subqueries",
  "strings",
] as const;
export type TerritoryId = (typeof TERRITORY_IDS)[number];

export const DIFFICULTIES = ["novice", "easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

const identifier = z
  .string()
  .regex(/^[a-z_][a-z0-9_]*$/, "use lower_snake_case identifiers (letters, digits, underscores)");

export const SqlValueSchema = z.union([z.string(), z.number(), z.null()]);
export type SqlValue = z.infer<typeof SqlValueSchema>;

export const ColumnSchema = z.object({
  name: identifier,
  type: z.enum(["INTEGER", "REAL", "TEXT", "DATE"]),
  pk: z.boolean().optional(),
  nullable: z.boolean().optional(),
  references: z.object({ table: identifier, column: identifier }).optional(),
  description: z.string().optional(),
});
export type Column = z.infer<typeof ColumnSchema>;

export const TableSchema = z
  .object({
    name: identifier,
    description: z.string().min(1),
    columns: z.array(ColumnSchema).min(1),
    rows: z.array(z.array(SqlValueSchema)),
  })
  .superRefine((t, ctx) => {
    const names = new Set<string>();
    for (const c of t.columns) {
      if (names.has(c.name))
        ctx.addIssue({ code: "custom", message: `duplicate column "${c.name}" in ${t.name}` });
      names.add(c.name);
    }
    t.rows.forEach((row, i) => {
      if (row.length !== t.columns.length) {
        ctx.addIssue({
          code: "custom",
          message: `${t.name} row ${i} has ${row.length} values, expected ${t.columns.length}`,
        });
        return;
      }
      row.forEach((v, j) => {
        const col = t.columns[j]!;
        if (v === null) {
          if (!col.nullable && !col.pk)
            ctx.addIssue({
              code: "custom",
              message: `${t.name} row ${i}: column "${col.name}" is NULL but not marked nullable`,
            });
          return;
        }
        const ok =
          col.type === "INTEGER"
            ? typeof v === "number" && Number.isInteger(v)
            : col.type === "REAL"
              ? typeof v === "number"
              : col.type === "DATE"
                ? typeof v === "string" && /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(v)
                : typeof v === "string";
        if (!ok)
          ctx.addIssue({
            code: "custom",
            message: `${t.name} row ${i}: value ${JSON.stringify(v)} does not match ${col.name} ${col.type}`,
          });
      });
    });
  });
export type Table = z.infer<typeof TableSchema>;

export const DatasetSchema = z.object({
  id: identifier,
  description: z.string(),
  tables: z.array(TableSchema).min(1),
});
export type Dataset = z.infer<typeof DatasetSchema>;

/** Interactive steps used by the Level 0 tutorial. */
export const TutorialStepSchema = z.object({
  title: z.string(),
  body: z.string(),
  /** What the learner must do to continue. */
  action: z.enum(["next", "click-column", "click-row", "click-cell", "run-query"]),
  /** For click-* actions: which column/row to target. */
  target: z.object({ column: z.string().optional(), row: z.number().int().optional() }).optional(),
  /** For run-query: the query that is pre-filled and run. */
  query: z.string().optional(),
});
export type TutorialStep = z.infer<typeof TutorialStepSchema>;

export const LevelSchema = z
  .object({
    id: z.number().int().min(0),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(2).max(60),
    territory: z.enum(TERRITORY_IDS),
    difficulty: z.enum(DIFFICULTIES),
    kind: z.enum(["challenge", "tutorial"]).default("challenge"),
    story: z.string().min(20),
    concept: z.object({
      title: z.string(),
      body: z.string().min(20),
      example: z.string().optional(),
    }),
    task: z.string().min(10),
    database: z.object({
      /** Reuse tables from shared datasets in content/datasets. */
      include: z
        .array(z.object({ dataset: identifier, tables: z.array(identifier).min(1) }))
        .default([]),
      /** Level-specific tables. */
      tables: z.array(TableSchema).default([]),
    }),
    starterQuery: z.string(),
    hints: z.tuple([z.string(), z.string(), z.string()]),
    solutions: z.array(z.string().min(6)).min(1),
    orderMatters: z.boolean(),
    /** If false, only values are compared (column names may differ). */
    checkColumnNames: z.boolean().default(true),
    xp: z.number().int().min(10).max(500),
    concepts: z.array(z.string()).min(1),
    tutorial: z.array(TutorialStepSchema).optional(),
  })
  .superRefine((l, ctx) => {
    if (l.kind === "tutorial" && !l.tutorial?.length)
      ctx.addIssue({ code: "custom", message: "tutorial levels need tutorial steps" });
    if (l.database.include.length === 0 && l.database.tables.length === 0)
      ctx.addIssue({ code: "custom", message: "a level needs at least one table" });
  });
export type LevelFile = z.input<typeof LevelSchema>;
export type ParsedLevel = z.output<typeof LevelSchema>;

/** A level with its datasets resolved into concrete tables: what the app consumes. */
export type Level = Omit<ParsedLevel, "database"> & { tables: Table[] };

/** Lightweight info used by the map / navigation (no seed data, no solutions). */
export type LevelSummary = Pick<
  Level,
  "id" | "slug" | "title" | "territory" | "difficulty" | "xp" | "concepts" | "kind"
>;

export const TERRITORIES: ReadonlyArray<{
  id: TerritoryId;
  name: string;
  tagline: string;
  emblem: string;
}> = [
  { id: "select", name: "The Gatehouse", tagline: "SELECT, WHERE, DISTINCT, LIKE, NULL", emblem: "gate" },
  { id: "joins", name: "The Bridges", tagline: "INNER, LEFT and self joins", emblem: "bridge" },
  { id: "aggregates", name: "The Treasury", tagline: "COUNT, SUM, AVG, MIN, MAX", emblem: "coin" },
  { id: "grouping", name: "The Barracks", tagline: "ORDER BY, GROUP BY, HAVING", emblem: "shield" },
  { id: "advanced", name: "The War Council", tagline: "CASE, multi-joins, conditional sums", emblem: "banner" },
  { id: "subqueries", name: "The Catacombs", tagline: "Scalar, IN, EXISTS, correlated", emblem: "key" },
  { id: "strings", name: "The Scriptorium", tagline: "Strings, dates, regex, windows", emblem: "quill" },
];
