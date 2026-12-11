/**
 * The homepage copy, kept apart from its layout so text can change without touching components.
 * Each fact about the product appears in one place on the page; check the others before adding one.
 */

export interface HomeFeature {
  title: string;
  description: string;
  link?: { label: string; href: string };
  tone?: "blue" | "purple" | "amber" | "grey";
}

/** How it works: three steps. */
export const STEPS: readonly { title: string; body: string }[] = [
  {
    title: "Write a query",
    body: "Type in an editor that knows the tables: completion offers columns, aliases and functions as you go.",
  },
  {
    title: "Watch it run",
    body: "SQL runs FROM and JOIN first, then WHERE, GROUP BY, HAVING, SELECT, ORDER BY. Each clause becomes a table on the canvas, and rows fly from one to the next.",
  },
  {
    title: "Check your answer",
    body: "Submit and see exactly what differs: missing rows, extra rows, wrong columns or order, as a diff.",
  },
];

/** What's inside: seven features, the first three on the top row. */
export const FEATURES: readonly HomeFeature[] = [
  {
    title: "Learn from zero",
    description: "Short lessons on a tiny database, each with tasks that check themselves.",
    tone: "blue",
    link: { label: "Start a lesson", href: "/learn" },
  },
  {
    title: "Answers carry over",
    description: "Same table names, column names and output columns as LeetCode's Top SQL 50.",
    tone: "purple",
    link: { label: "See the problems", href: "/problems" },
  },
  {
    title: "A canvas, not a log",
    description: "Zoom, pan, replay the run step by step, or go full screen.",
    tone: "amber",
  },
  {
    title: "Hints in three steps",
    description: "Each says a little more. The third is the answer.",
  },
  {
    title: "Concepts on hand",
    description: "One short note per SQL idea, on every problem that uses it.",
  },
  {
    title: "Friendly errors",
    description: "A typo in a column name comes back with the name you meant.",
  },
  {
    title: "Nothing to install",
    description: "SQLite runs right in your browser, so every query answers instantly.",
  },
];

/** A line under the demo for a visitor who has not met a join yet. */
export const DEMO_GLOSS =
  "This is a join, run one clause at a time. You do not need to know it yet.";

/** Questions, answered once. */
export const FAQ: readonly { q: string; a: string }[] = [
  {
    q: "Will my answers work on LeetCode?",
    a: "Mostly. Table names, column names and output columns match LeetCode, but the sample data is ours. The site runs SQLite with MySQL's DATEDIFF, DATE_FORMAT, IF and CONCAT available. The one gap to know: dividing two whole numbers drops the fraction, so multiply by 1.0 first.",
  },
  {
    q: "Is this part of LeetCode?",
    a: "No. The problem list follows LeetCode's Top SQL 50 study plan, but the statements and sample data are written for this site, and each problem links to the original.",
  },
  {
    q: "Where is my progress saved?",
    a: "In your account, so it follows you to any device you sign in on. A copy is also kept in this browser, so your latest work is not lost if the connection drops.",
  },
  {
    q: "What do I need to know first?",
    a: "Nothing. Lesson 1 starts with what a table is.",
  },
];
