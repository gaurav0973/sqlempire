import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { CANVAS_SLUGS } from "@/lib/canvas";
import { getProblem, loadProblems } from "@/content/loader";
import { LevelSession } from "@/engine/session";
import { buildFlow } from "./flow";

/** Every problem on the canvas must draw its own reference solutions without falling back. */
describe("canvas problems", () => {
  it("every problem opens in the canvas", () => {
    const missing = loadProblems()
      .map((p) => p.slug)
      .filter((slug) => !CANVAS_SLUGS.has(slug));
    expect(missing).toEqual([]);
  });

  for (const slug of CANVAS_SLUGS) {
    it(`${slug}: solutions and starter draw a chain`, async () => {
      const p = getProblem(slug)!;
      expect(p, "problem exists").toBeTruthy();
      expect(p.lessons?.length ?? 0, "has Concepts lessons").toBeGreaterThanOrEqual(3);
      const inputs = p.tables.map((t) => ({
        name: t.name,
        columns: t.columns.map((c) => c.name),
        rows: t.rows,
      }));
      const SQL = await initSqlJs();
      const mode =
        p.kind === "mutation"
          ? ({ kind: "mutation", checkQuery: p.checkQuery! } as const)
          : ({ kind: "query" } as const);
      // A DELETE problem starts from an unfinished statement, so only its solutions must draw.
      for (const sql of p.kind === "mutation" ? p.solutions : [p.starterQuery, ...p.solutions]) {
        const session = new LevelSession(SQL, p.tables, mode);
        const out = session.visualize(sql);
        session.close();
        expect(out.ok, sql).toBe(true);
        if (!out.ok || !out.viz.supported) throw new Error(`unsupported: ${sql}`);
        const flow = buildFlow(out.viz.stages, inputs);
        expect(flow.finalId, sql).toBeTruthy();
        // A FROM reads an input card, or builds its own card (a CTE or subquery). It must never build
        // a second copy of a plain input table.
        const bare = (cols: string[]) => cols.map((c) => c.split(".").pop()).join(",");
        for (const st of flow.steps.filter((x) => x.clause === "FROM")) {
          const built = flow.cards.find((c) => c.id === st.cardId);
          if (!built) {
            expect(st.uses.length, `${sql}: FROM uses an input`).toBeGreaterThan(0);
            continue;
          }
          const copy = flow.inputs.some(
            (c) => c.total === built.total && bare(c.columns) === bare(built.columns),
          );
          expect(copy, `${sql}: FROM duplicates an input`).toBe(false);
        }
        const final = flow.cards.find((c) => c.id === flow.finalId)!;
        expect(final.rows.length, sql).toBeGreaterThan(0);
        // Every output row must trace back to a source row.
        for (const r of final.rows) expect(r.from.length, sql).toBeGreaterThan(0);
      }
    });
  }
});
