/**
 * Precomputes the landing page's visualizer demo, so the landing page can play a real
 * step-by-step run without downloading the SQL engine.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import initSqlJs from "sql.js";
import { getProblem } from "../content/loader";
import { LevelSession } from "../engine/session";

export const DEMO_SLUG = "customer-who-visited-but-did-not-make-any-transactions";
const DEMO_SQL = `SELECT v.customer_id, COUNT(*) AS count_no_trans
FROM Visits v
LEFT JOIN Transactions t ON t.visit_id = v.visit_id
WHERE t.transaction_id IS NULL
GROUP BY v.customer_id;`;

async function main() {
  const p = getProblem(DEMO_SLUG);
  if (!p) throw new Error(`demo problem ${DEMO_SLUG} not found`);
  const session = new LevelSession(await initSqlJs(), p.tables);
  const out = session.visualize(DEMO_SQL);
  session.close();
  if (!out.ok || !out.viz.supported) throw new Error("demo query did not visualize");
  const file = join(process.cwd(), "content", "generated", "demo.json");
  writeFileSync(
    file,
    JSON.stringify({ slug: p.slug, title: p.title, sql: DEMO_SQL, stages: out.viz.stages }) + "\n",
  );
  console.log(`✓ landing demo: ${out.viz.stages.length} stages`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
