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

export const SECTIONS: ReadonlyArray<{
  id: SectionId;
  name: string;
  topics: string;
  /** Slugs of the Learn lessons to read before this section, in order. */
  learnFirst: readonly string[];
}> = [
  {
    id: "select",
    name: "Select",
    topics: "SELECT, WHERE, NULL, DISTINCT",
    learnFirst: ["where", "filtering"],
  },
  {
    id: "joins",
    name: "Basic joins",
    topics: "INNER, LEFT, CROSS and self joins",
    learnFirst: ["join", "joins-more"],
  },
  {
    id: "aggregates",
    name: "Basic aggregate functions",
    topics: "COUNT, SUM, AVG, ROUND",
    learnFirst: ["aggregates"],
  },
  {
    id: "grouping",
    name: "Sorting and grouping",
    topics: "GROUP BY, HAVING, ORDER BY",
    learnFirst: ["group-by", "having"],
  },
  {
    id: "advanced",
    name: "Advanced select and joins",
    topics: "CASE, UNION, window functions",
    learnFirst: ["case", "union", "windows"],
  },
  {
    id: "subqueries",
    name: "Subqueries",
    topics: "IN, scalar and correlated subqueries",
    learnFirst: ["subqueries", "cte"],
  },
  {
    id: "strings",
    name: "Advanced string functions, regex and clauses",
    topics: "String functions, LIKE, REGEXP, DELETE",
    learnFirst: ["strings", "delete"],
  },
];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;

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
    /** Names of entries in content/concepts.json, in the order they matter for this problem. */
    concepts: z.array(z.string()).min(1).max(6),
  })
  .superRefine((p, ctx) => {
    if (p.kind === "mutation" && !p.checkQuery)
      ctx.addIssue({ code: "custom", message: "mutation problems need a checkQuery" });
    if (p.orderMatters && !p.orderNote)
      ctx.addIssue({ code: "custom", message: "problems where order matters need an orderNote" });
  });
export type Problem = z.output<typeof ProblemSchema>;

/**
 * A problem as the browser gets it: everything but the reference solutions and the hints (the third hint
 * is the answer). Both stay on the server: answers are checked by `POST /api/problems/[slug]/check`, and
 * hints are handed out one at a time by `POST /api/problems/[slug]/hints`.
 */
export type PublicProblem = Omit<Problem, "solutions" | "hints">;

/** Lightweight info for lists and navigation (no seed data, no solutions). */
export type ProblemSummary = Pick<
  Problem,
  "id" | "slug" | "title" | "leetcodeId" | "section" | "difficulty" | "concepts"
>;

export const leetcodeUrl = (slug: string) => `https://leetcode.com/problems/${slug}/`;

/**
 * One SQL idea, explained once, in a sentence or two. Problems list the ideas they use by name, and
 * their Concepts tab shows these entries, so each idea has exactly one explanation on the site.
 * Text may mark code with `backticks`.
 */
export const ConceptSchema = z.object({
  /** How problems refer to it, and its heading, e.g. "LEFT JOIN" or "self join". */
  name: z.string().min(1).max(40),
  body: z.string().min(10).max(240),
  example: z.string().optional(),
  /** Slug of the Learn lesson that teaches it in full. */
  lesson: z.string().optional(),
});
export type Concept = z.infer<typeof ConceptSchema>;

/** One short piece of teaching inside a lesson: a title, a paragraph or two, an optional example. */
const LessonSectionSchema = z.object({
  title: z.string().min(3),
  /** Paragraphs separated by blank lines; `backticks` mark code. */
  body: z.string().min(20).max(320),
  example: z.string().optional(),
});

/**
 * A Learn lesson: a concept taught on a tiny sample database, with a live canvas and a few tasks.
 * Lessons are read in order; every problem stays open regardless.
 */
export const LessonSchema = z
  .object({
    /** Position in the Learn track, starting at 1. */
    id: z.number().int().min(1),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(3).max(80),
    /** One sentence for the lesson list. */
    summary: z.string().min(10).max(160),
    /** The group it has in the lesson list; neighbouring lessons with the same stage share a heading. */
    stage: z.string().min(3).max(40),
    intro: z.array(LessonSectionSchema).min(2).max(8),
    tables: z.array(TableSchema).min(1),
    /**
     * "query": tasks are SELECT statements. "mutation": tasks are DELETE statements, and the result is
     * `checkQuery` run on the changed table (the same as a mutation problem).
     */
    kind: z.enum(["query", "mutation"]).default("query"),
    checkQuery: z.string().optional(),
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
  })
  .superRefine((l, ctx) => {
    if (l.kind === "mutation" && !l.checkQuery)
      ctx.addIssue({ code: "custom", message: "mutation lessons need a checkQuery" });
  });
export type Lesson = z.infer<typeof LessonSchema>;

export type LessonSummary = Pick<Lesson, "id" | "slug" | "title" | "summary" | "stage">;

/** A lesson task as the browser gets it: no solution (checked by the server). */
export type PublicLessonTask = Omit<Lesson["tasks"][number], "solution">;

/** A lesson as the browser gets it: every task without its solution. */
export type PublicLesson = Omit<Lesson, "tasks"> & { tasks: PublicLessonTask[] };

/** The keyword a lesson teaches, from the start of its title ("SELECT: choosing what to see" -> "SELECT"). */
export const lessonTopic = (l: Pick<Lesson, "title">): string => l.title.split(":")[0]!;

export const INTERVIEW_KINDS = ["concept", "query", "trap"] as const;
export type InterviewKind = (typeof INTERVIEW_KINDS)[number];

/**
 * One question interviewers ask about a lesson's topic, with a short answer. Stored once here: the
 * Interview page lists them all, and each lesson lists its own. Text may mark code with `backticks`.
 * concept: explain it. query: write it. trap: spot the bug.
 */
export const InterviewQuestionSchema = z.object({
  /** Position in the file, starting at 1. */
  id: z.number().int().min(1),
  /** Slug of the lesson that teaches the topic. */
  lesson: z.string(),
  kind: z.enum(INTERVIEW_KINDS),
  question: z.string().min(10).max(200),
  answer: z.string().min(10).max(360),
  /** A query that shows the answer, when there is one. */
  example: z.string().optional(),
});
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;

/** Theory topics, in the order a learner needs them. */
export const THEORY_TOPICS = [
  { slug: "basics", title: "Database basics" },
  { slug: "keys", title: "Keys" },
  { slug: "constraints", title: "Constraints and data types" },
  { slug: "design", title: "Relationships and design" },
  { slug: "normalisation", title: "Normalisation" },
  { slug: "objects", title: "Views, procedures and triggers" },
  { slug: "transactions", title: "Transactions and isolation" },
  { slug: "locking", title: "Locking and deadlocks" },
  { slug: "indexes", title: "Indexes" },
  { slug: "performance", title: "Query performance" },
  { slug: "scaling", title: "Scaling and distribution" },
  { slug: "analytics", title: "Analytics and NoSQL" },
  { slug: "security", title: "Security" },
] as const;
export type TheoryTopic = (typeof THEORY_TOPICS)[number];

export const TheoryQuestionSchema = z.object({
  id: z.number().int().min(1),
  topic: z.enum(THEORY_TOPICS.map((t) => t.slug) as [string, ...string[]]),
  question: z.string().min(10).max(200),
  answer: z.string().min(10).max(400),
  example: z.string().optional(),
});
export type TheoryQuestion = z.infer<typeof TheoryQuestionSchema>;
