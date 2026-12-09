/**
 * Validates every problem file (Zod schema + cross-references) and runs each reference solution
 * against its own seed data: every solution must pass the validator, agree with the others, return
 * exactly the declared columns, and produce at least one row. Exits non-zero on any problem, which
 * fails CI and the build. Pass --viz to also report which solutions the step simulator can't show.
 */
import initSqlJs from "sql.js";
import { loadProblems } from "../content/loader";
import { LevelSession, type SessionMode } from "../engine/session";

async function main() {
  const problems = loadProblems();
  const SQL = await initSqlJs();
  const failures: string[] = [];
  const vizGaps: string[] = [];
  const showViz = process.argv.includes("--viz");

  for (const p of problems) {
    const mode: SessionMode =
      p.kind === "mutation" ? { kind: "mutation", checkQuery: p.checkQuery! } : { kind: "query" };
    const session = new LevelSession(SQL, p.tables, mode);
    const spec = { orderMatters: p.orderMatters, checkColumnNames: p.checkColumnNames };
    try {
      for (const [i, sol] of p.solutions.entries()) {
        // Each solution is checked against every *other* solution, so they must all agree.
        const others = p.solutions.length > 1 ? p.solutions.filter((_, j) => j !== i) : p.solutions;
        const out = session.check(sol, { ...spec, solutions: others });
        const tag = `#${p.id} ${p.slug} (solution ${i + 1})`;
        if (!out.ok)
          failures.push(`${tag}: errored: ${out.error.raw ?? out.error.title}\n  ${sol}`);
        else if (!out.verdict.pass)
          failures.push(
            `${tag}: disagrees with the other solutions: ${out.verdict.message}\n  ${sol}`,
          );
        else if (out.run.rows.length === 0) failures.push(`${tag}: returns no rows`);
        else if (out.run.columns.join(",") !== p.returns.join(","))
          failures.push(
            `${tag}: returns columns ${out.run.columns.join(", ")}, but the problem declares ${p.returns.join(", ")}`,
          );
        if (showViz) {
          const v = session.visualize(sol);
          if (v.ok && !v.viz.supported) vizGaps.push(`${tag}: ${v.viz.reason}`);
        }
      }
    } catch (e) {
      failures.push(`#${p.id} ${p.slug}: ${(e as Error).message}`);
    } finally {
      session.close();
    }
  }
  if (showViz)
    console.log(
      vizGaps.length
        ? `Not visualised (${vizGaps.length}):\n${vizGaps.join("\n")}`
        : "All solutions visualise.",
    );
  if (failures.length) {
    console.error(`✗ ${failures.length} content problem(s):\n` + failures.join("\n"));
    process.exit(1);
  }
  console.log(`✓ ${problems.length} problems valid; all reference solutions agree and pass.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
