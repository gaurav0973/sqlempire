import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { LevelSession } from "@/engine/session";
import { buildFlow } from "@/visualizer/flow";
import { getLessonSummaries, loadLessons } from "./loader";

describe("lessons", () => {
  it("load, in order, with summaries", () => {
    const lessons = loadLessons();
    expect(lessons.map((l) => l.slug)).toEqual(["select", "where", "join"]);
    expect(getLessonSummaries()).toHaveLength(lessons.length);
  });

  for (const lesson of loadLessons()) {
    it(`${lesson.slug}: starter draws and every task has a working solution`, async () => {
      const SQL = await initSqlJs();
      const inputs = lesson.tables.map((t) => ({
        name: t.name,
        columns: t.columns.map((c) => c.name),
        rows: t.rows,
      }));
      const session = new LevelSession(SQL, lesson.tables, { kind: "query" });
      try {
        for (const sql of [lesson.starterQuery, ...lesson.tasks.map((t) => t.solution)]) {
          const out = session.visualize(sql);
          expect(out.ok, sql).toBe(true);
          if (!out.ok || !out.viz.supported) throw new Error(`unsupported: ${sql}`);
          const flow = buildFlow(out.viz.stages, inputs);
          expect(flow.finalId, sql).toBeTruthy();
          expect(out.final.rows.length, `${sql} returns rows`).toBeGreaterThan(0);
        }
        for (const [i, task] of lesson.tasks.entries()) {
          const out = session.check(task.solution, {
            solutions: [task.solution],
            orderMatters: task.orderMatters ?? false,
            checkColumnNames: task.checkColumnNames ?? false,
          });
          expect(out.ok && out.verdict.pass, `task ${i + 1} passes against itself`).toBe(true);
        }
      } finally {
        session.close();
      }
    });
  }
});
