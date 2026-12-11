import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { LevelSession } from "@/engine/session";
import { buildFlow } from "@/visualizer/flow";
import { tableShapes } from "./tables";
import {
  getLessonSummaries,
  loadLessons,
  loadProblems,
  toPublicLesson,
  toPublicProblem,
} from "./loader";
import { SECTIONS } from "./schema";

describe("lessons", () => {
  it("load, in order, with summaries", () => {
    const lessons = loadLessons();
    expect(lessons.map((l) => l.slug)).toEqual([
      "select",
      "where",
      "join",
      "filtering",
      "sorting",
      "aggregates",
      "group-by",
      "having",
      "order-of-execution",
      "case",
      "joins-more",
      "dates",
      "strings",
      "subqueries",
      "union",
      "cte",
      "windows",
      "windows-2",
      "delete",
    ]);
    expect(getLessonSummaries()).toHaveLength(lessons.length);
  });

  it("are all named by the sections that say to learn them first", () => {
    const slugs = new Set(loadLessons().map((l) => l.slug));
    for (const s of SECTIONS) for (const l of s.learnFirst) expect(slugs.has(l), l).toBe(true);
  });

  for (const lesson of loadLessons()) {
    it(`${lesson.slug}: starter draws and every task has a working solution`, async () => {
      const SQL = await initSqlJs();
      const inputs = tableShapes(lesson.tables);
      const session = new LevelSession(
        SQL,
        lesson.tables,
        lesson.kind === "mutation"
          ? { kind: "mutation", checkQuery: lesson.checkQuery! }
          : { kind: "query" },
      );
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

describe("what the browser gets", () => {
  it("never includes a solution or a hint of a problem, or a task solution of a lesson", () => {
    for (const p of loadProblems()) {
      const pub = JSON.stringify(toPublicProblem(p));
      expect(pub).not.toContain('"solutions"');
      expect(pub).not.toContain('"hints"');
      for (const s of p.solutions) expect(pub).not.toContain(JSON.stringify(s).slice(1, -1));
    }
    for (const l of loadLessons()) {
      const pub = toPublicLesson(l);
      expect(pub.tasks).toHaveLength(l.tasks.length);
      for (const t of pub.tasks) expect(t).not.toHaveProperty("solution");
    }
  });
});
