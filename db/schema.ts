/**
 * The database schema (Postgres on Neon, through Drizzle).
 *
 * Only per-learner data lives here: progress, daily activity, every submission and the badges earned. The
 * problems, lessons and questions stay in `content/` files (served by the API); answers are checked on the
 * server against those files. Layout, theme and playback speed stay on the device.
 * Identity belongs to Clerk: `users.id` is the Clerk user id, and no email, name or password is stored.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const at = (name: string) => timestamp(name, { withTimezone: true });

/** One row per person who has signed in and saved something. Created on first use, so no webhook is needed. */
export const users = pgTable("users", {
  /** The Clerk user id (`user_...`). */
  id: text("id").primaryKey(),
  createdAt: at("created_at").notNull().defaultNow(),
  lastSeenAt: at("last_seen_at").notNull().defaultNow(),
});

/** One row per problem a learner has opened or tried. The slug is the problem's slug in `content/problems`. */
export const problemProgress = pgTable(
  "problem_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    problemSlug: text("problem_slug").notNull(),
    solved: boolean("solved").notNull().default(false),
    solvedAt: at("solved_at"),
    /** Submissions made before solving it. */
    attempts: integer("attempts").notNull().default(0),
    /** The most hints ever revealed (0 to 3). */
    hintsUsed: smallint("hints_used").notNull().default(0),
    /** The last query in the editor, so the work is there on another device. */
    lastQuery: text("last_query"),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.problemSlug] }),
    check("problem_progress_hints_range", sql`${t.hintsUsed} between 0 and 3`),
    check("problem_progress_attempts_range", sql`${t.attempts} >= 0`),
    check(
      "problem_progress_query_length",
      sql`${t.lastQuery} is null or char_length(${t.lastQuery}) <= 10000`,
    ),
  ],
);

/** One row per lesson task a learner has passed. A lesson is done when all its tasks have a row. */
export const lessonTaskProgress = pgTable(
  "lesson_task_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonSlug: text("lesson_slug").notNull(),
    /** 0-based position of the task in the lesson. */
    taskIndex: smallint("task_index").notNull(),
    completedAt: at("completed_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.lessonSlug, t.taskIndex] }),
    check("lesson_task_progress_index_range", sql`${t.taskIndex} between 0 and 49`),
  ],
);

/**
 * What a learner did on each day, for streaks and the profile graph. One row per user per day they were
 * active. `day` is the learner's own local date, sent by their browser, so a streak follows their calendar.
 */
export const dailyActivity = pgTable(
  "daily_activity",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    solves: integer("solves").notNull().default(0),
    tasks: integer("tasks").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.day] }),
    check(
      "daily_activity_counts",
      sql`${t.attempts} >= 0 and ${t.solves} >= 0 and ${t.tasks} >= 0`,
    ),
  ],
);

/**
 * Every submission a learner makes: a problem's Submit or a lesson task's Check (the quiet check after
 * Run is not saved). Written only by the check routes, after the server has checked the query itself.
 */
export const submissions = pgTable(
  "submissions",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** "problem" or "lesson". */
    kind: text("kind").notNull(),
    /** The problem's or the lesson's slug. */
    slug: text("slug").notNull(),
    /** The lesson task (0-based); null for a problem. */
    task: smallint("task"),
    query: text("query").notNull(),
    pass: boolean("pass").notNull(),
    /** The verdict kind ("pass", "rows", "order"...) or "error" when the query could not run. */
    verdict: text("verdict").notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("submissions_user_slug_idx").on(t.userId, t.kind, t.slug, t.createdAt),
    check("submissions_kind", sql`${t.kind} in ('problem', 'lesson')`),
    check("submissions_query_length", sql`char_length(${t.query}) <= 10000`),
    check(
      "submissions_task",
      sql`(${t.kind} = 'problem' and ${t.task} is null) or (${t.kind} = 'lesson' and ${t.task} between 0 and 49)`,
    ),
  ],
);

/**
 * The badges a learner has earned and when. A badge is worked out from progress (lib/gamify.ts) and
 * saved here the first time it is earned, so it is never taken away when the rules change.
 */
export const userBadges = pgTable(
  "user_badges",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    badgeId: text("badge_id").notNull(),
    earnedAt: at("earned_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeId] })],
);

/**
 * Settings the admin changes from the dashboard, one row per key (for now only `announcement`, a message
 * shown to everyone). Not learner data and not content: just switches for running the site.
 */
export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: at("updated_at").notNull().defaultNow(),
  /** The Clerk user id of the admin who last changed it. */
  updatedBy: text("updated_by"),
});

/**
 * What the admins did from the dashboard: who, what, to whom and when. Append-only. The target is not a
 * foreign key, so the record survives when the person it was about is deleted.
 */
export const adminAudit = pgTable(
  "admin_audit",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    adminId: text("admin_id").notNull(),
    action: text("action").notNull(),
    target: text("target"),
    detail: text("detail"),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [index("admin_audit_created_idx").on(t.createdAt)],
);

/**
 * The theory questions (database basics, keys, ACID, indexes and so on), edited from the admin dashboard.
 * Shown on /theory. Order is the topic's place in THEORY_TOPICS, then `position`. `content/theory.json`
 * is the seed and a backup (`npm run db:seed-questions`), not what the site reads once these rows exist.
 */
export const theoryQuestions = pgTable(
  "theory_questions",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    /** A slug from THEORY_TOPICS. */
    topic: text("topic").notNull(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    example: text("example"),
    position: integer("position").notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("theory_questions_question_uq").on(sql`lower(${t.question})`),
    index("theory_questions_order_idx").on(t.topic, t.position),
  ],
);

/**
 * The catches (what interviewers ask about each lesson's topic), edited from the admin dashboard. Shown on
 * /interview and inside each lesson. Order is the lesson's place in the course, then `position`.
 * `content/interview.json` is the seed and a backup.
 */
export const catchQuestions = pgTable(
  "catch_questions",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    /** The slug of the lesson that teaches the topic (a file in content/learn). */
    lesson: text("lesson").notNull(),
    /** "concept", "query" or "trap". */
    kind: text("kind").notNull(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    example: text("example"),
    position: integer("position").notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("catch_questions_question_uq").on(sql`lower(${t.question})`),
    index("catch_questions_order_idx").on(t.lesson, t.position),
    check("catch_questions_kind", sql`${t.kind} in ('concept', 'query', 'trap')`),
  ],
);
