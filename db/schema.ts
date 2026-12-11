/**
 * The database schema (Postgres on Neon, through Drizzle).
 *
 * Only what must follow a learner across devices lives here. The problems, lessons, questions and the
 * answer check stay in the app and the browser; layout, theme and playback speed stay on the device.
 * Identity belongs to Clerk: `users.id` is the Clerk user id, and no email, name or password is stored.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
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
