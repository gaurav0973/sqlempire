import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { CANVAS_SLUGS } from "@/lib/canvas";
import { getProblem } from "@/content/loader";
import { LevelSession } from "@/engine/session";
import { buildFlow } from "./flow";

/** Every problem on the canvas must draw its own reference solutions without falling back. */
describe("canvas problems", () => {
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
      for (const sql of [p.starterQuery, ...p.solutions]) {
        const session = new LevelSession(SQL, p.tables, { kind: "query" });
        const out = session.visualize(sql);
        session.close();
        expect(out.ok, sql).toBe(true);
        if (!out.ok || !out.viz.supported) throw new Error(`unsupported: ${sql}`);
        const flow = buildFlow(out.viz.stages, inputs);
        expect(flow.finalId, sql).toBeTruthy();
        // A plain table in FROM is an input card, not a second copy of it.
        for (const st of flow.steps.filter((x) => x.clause === "FROM"))
          expect(st.uses.length, `${sql}: FROM uses an input`).toBeGreaterThan(0);
        const final = flow.cards.find((c) => c.id === flow.finalId)!;
        expect(final.rows.length, sql).toBeGreaterThan(0);
        // Every output row must trace back to a source row.
        for (const r of final.rows) expect(r.from.length, sql).toBeGreaterThan(0);
      }
    });
  }
});
