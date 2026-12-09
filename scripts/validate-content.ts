/**
 * Validates every level and dataset file (Zod schema + cross-references) and runs each reference
 * solution against its own seed data. Exits non-zero on any problem, which fails CI and the build.
 */
import initSqlJs from "sql.js";
import { loadLevels } from "../content/loader";
import { LevelSession } from "../engine/session";

async function main() {
  const levels = loadLevels();
  const SQL = await initSqlJs();
  const failures: string[] = [];
  for (const level of levels) {
    const session = new LevelSession(SQL, level.tables);
    try {
      for (const sol of level.solutions) {
        const out = session.check(sol, { solutions: level.solutions, orderMatters: level.orderMatters, checkColumnNames: level.checkColumnNames });
        if (!out.ok) failures.push(`level ${level.id}: solution errored: ${out.error.raw ?? out.error.title}\n  ${sol}`);
        else if (!out.verdict.pass) failures.push(`level ${level.id}: solution does not pass: ${out.verdict.message}\n  ${sol}`);
        else if (out.run.rows.length === 0) failures.push(`level ${level.id}: solution returns no rows`);
      }
    } catch (e) {
      failures.push(`level ${level.id}: ${(e as Error).message}`);
    } finally {
      session.close();
    }
  }
  if (failures.length) {
    console.error(`✗ ${failures.length} content problem(s):\n` + failures.join("\n"));
    process.exit(1);
  }
  console.log(`✓ ${levels.length} levels valid; all reference solutions pass.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
