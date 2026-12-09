import { z } from "zod";

/**
 * The seven sections of the LeetCode "Top SQL 50" study plan, in order.
 * Problem statements are written in our own words; table and column names follow the original
 * problems so a solution written here carries over.
 */
export const SECTION_IDS = [
  "select",
  "joins",
  "aggregates",
  "grouping",
  "advanced",
  "subqueries",
  "strings",
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const SECTIONS: ReadonlyArray<{ id: SectionId; name: string; topics: string }> = [
  { id: "select", name: "Select", topics: "SELECT, WHERE, NULL, DISTINCT" },
  { id: "joins", name: "Basic joins", topics: "INNER, LEFT, CROSS and self joins" },
  { id: "aggregates", name: "Basic aggregate functions", topics: "COUNT, SUM, AVG, ROUND" },
  { id: "grouping", name: "Sorting and grouping", topics: "GROUP BY, HAVING, ORDER BY" },
  { id: "advanced", name: "Advanced select and joins", topics: "CASE, UNION, window functions" },
  { id: "subqueries", name: "Subqueries", topics: "IN, scalar and correlated subqueries" },
  {
    id: "strings",
    name: "Advanced string functions, regex and clauses",
    topics: "String functions, LIKE, REGEXP, DELETE",
  },
];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Table and column names keep LeetCode's spelling, so mixed case is allowed. */
const identifier = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "use letters, digits and underscores");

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
      if (names.has(c.name.toLowerCase()))
        ctx.addIssue({ code: "custom", message: `duplicate column "${c.name}" in ${t.name}` });
      names.add(c.name.toLowerCase());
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
          if (!col.nullable)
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

export const ProblemSchema = z
  .object({
    /** Position in the study plan, 1 to 50. */
    id: z.number().int().min(1).max(50),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(2).max(80),
    leetcodeId: z.number().int().positive(),
    section: z.enum(SECTION_IDS),
    difficulty: z.enum(DIFFICULTIES),
    /** The task in plain words (our own wording). Paragraphs separated by blank lines. */
    task: z.string().min(20),
    /** Exact output columns, in order. */
    returns: z.array(z.string().min(1)).min(1),
    /** How rows must be ordered, in words; omitted means any order. */
    orderNote: z.string().optional(),
    /** The SQL idea this problem practises, explained for a beginner. */
    concept: z.object({
      title: z.string(),
      body: z.string().min(20),
      example: z.string().optional(),
    }),
    /**
     * Optional longer teaching notes, built up from first principles for someone who has never seen
     * the idea. Shown in the Concepts tab, in reading order.
     */
    lessons: z
      .array(
        z.object({
          title: z.string().min(3),
          /** Paragraphs separated by blank lines. */
          body: z.string().min(40),
          example: z.string().optional(),
        }),
      )
      .max(10)
      .optional(),
    tables: z.array(TableSchema).min(1),
    /**
     * "query": the learner writes a SELECT. "mutation": the learner writes a DELETE, and the result
     * is `checkQuery` run on the changed table.
     */
    kind: z.enum(["query", "mutation"]).default("query"),
    checkQuery: z.string().optional(),
    starterQuery: z.string(),
    hints: z.tuple([z.string(), z.string(), z.string()]),
    solutions: z.array(z.string().min(6)).min(1),
    orderMatters: z.boolean(),
    /** If false, only values are compared (column names may differ). */
    checkColumnNames: z.boolean().default(true),
    concepts: z.array(z.string()).min(1),
  })
  .superRefine((p, ctx) => {
    if (p.kind === "mutation" && !p.checkQuery)
      ctx.addIssue({ code: "custom", message: "mutation problems need a checkQuery" });
    if (p.orderMatters && !p.orderNote)
      ctx.addIssue({ code: "custom", message: "problems where order matters need an orderNote" });
  });
export type ProblemFile = z.input<typeof ProblemSchema>;
export type Problem = z.output<typeof ProblemSchema>;

/** Lightweight info for lists and navigation (no seed data, no solutions). */
export type ProblemSummary = Pick<
  Problem,
  "id" | "slug" | "title" | "leetcodeId" | "section" | "difficulty" | "concepts"
>;

export const leetcodeUrl = (slug: string) => `https://leetcode.com/problems/${slug}/`;

/** One short piece of teaching inside a lesson: a title, paragraphs, and an optional SQL example. */
const LessonSectionSchema = z.object({
  title: z.string().min(3),
  /** Paragraphs separated by blank lines. */
  body: z.string().min(40),
  example: z.string().optional(),
});

/**
 * A Learn lesson: a concept taught on a tiny sample database, with a live canvas and a few tasks.
 * Lessons are read in order; every problem stays open regardless.
 */
export const LessonSchema = z.object({
  /** Position in the Learn track, starting at 1. */
  id: z.number().int().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(3).max(80),
  /** One sentence for the lesson list. */
  summary: z.string().min(10).max(160),
  /** Concept names as problems spell them (`Problem.concepts`), used to link problems to this lesson. */
  covers: z.array(z.string().min(1)).min(1),
  intro: z.array(LessonSectionSchema).min(2).max(8),
  tables: z.array(TableSchema).min(1),
  /** What the editor starts with; it must run and draw. */
  starterQuery: z.string().min(5),
  /** Small exercises, each checked against its own solution. */
  tasks: z
    .array(
      z.object({
        prompt: z.string().min(10),
        hint: z.string().min(5).optional(),
        solution: z.string().min(5),
        orderMatters: z.boolean().optional(),
        checkColumnNames: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(6),
  /** Problem slugs to practise this on, in the order to try them. */
  practice: z.array(z.string()).max(8),
});
export type Lesson = z.infer<typeof LessonSchema>;

export type LessonSummary = Pick<Lesson, "id" | "slug" | "title" | "summary" | "covers">;
