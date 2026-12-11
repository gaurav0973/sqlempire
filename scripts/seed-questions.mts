/**
 * Load the theory questions and the catches from `content/theory.json` and `content/interview.json` into
 * the database. By default it only fills a table that is empty. `--force` empties the table first, which
 * throws away edits made on the dashboard: export them first (Questions tab, Download).
 *
 *   npm run db:seed-questions
 *   npm run db:seed-questions -- --force
 */
import { loadInterview, loadTheory } from "../content/loader";
import { seedQuestions } from "../db/questions";

try {
  process.loadEnvFile(".env.local");
} catch {
  // The variables may already be set in the environment.
}

const force = process.argv.includes("--force");
const done = await seedQuestions(loadTheory(), loadInterview(), force);
console.log(
  `theory: ${done.theory ? `${done.theory} loaded` : "left alone (already has rows)"}; catches: ${done.catches ? `${done.catches} loaded` : "left alone (already has rows)"}`,
);
