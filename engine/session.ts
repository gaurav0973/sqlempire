/**
 * A level session: one seeded, read-only SQLite database plus the operations the UI needs.
 * Pure TypeScript over sql.js, so it runs identically inside the Web Worker and in Node tests.
 */
import type { Database, SqlJsStatic } from "sql.js";
import type { Table } from "@/content/schema";
import { computeStages } from "@/visualizer/compute";
import type { VizOutcome } from "@/visualizer/types";
import { createExecutor, createLevelDatabase } from "./database";
import { friendlyError } from "./errors";
import { guardStatement } from "./guard";
import { compareResults } from "./validator";
import { LIMITS, type CheckOutcome, type Executor, type FriendlyError, type RunOutcome, type SchemaInfo } from "./types";

export interface CheckSpec {
  solutions: string[];
  orderMatters: boolean;
  checkColumnNames: boolean;
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

export class LevelSession {
  readonly db: Database;
  readonly exec: Executor;
  readonly schema: SchemaInfo;

  constructor(SQL: SqlJsStatic, tables: Table[]) {
    this.db = createLevelDatabase(SQL, tables);
    this.exec = createExecutor(this.db);
    this.schema = { tables: tables.map((t) => ({ name: t.name, columns: t.columns.map((c) => c.name) })) };
  }

  private toError(e: unknown, sql: string): FriendlyError {
    return friendlyError(e instanceof Error ? e.message : String(e), sql, this.schema);
  }

  run(sql: string, maxRows: number = LIMITS.displayRows): RunOutcome {
    const g = guardStatement(sql);
    if (!g.ok) return { ok: false, error: { kind: "blocked", title: g.title, explanation: g.explanation, suggestion: g.suggestion } };
    const t0 = now();
    try {
      const result = this.exec.query(g.sql, maxRows);
      return { ok: true, result, ms: Math.round(now() - t0) };
    } catch (e) {
      return { ok: false, error: this.toError(e, g.sql) };
    }
  }

  check(sql: string, spec: CheckSpec): CheckOutcome {
    const mine = this.run(sql, LIMITS.validateRows);
    if (!mine.ok) return mine;
    // Reference solutions are trusted content; they bypass the guard but still run read-only.
    let best: ReturnType<typeof compareResults> | undefined;
    for (const sol of spec.solutions) {
      let expected;
      try {
        expected = this.exec.query(sol, LIMITS.validateRows);
      } catch (e) {
        throw new Error(`Reference solution failed: ${(e as Error).message}\n${sol}`);
      }
      const v = compareResults(mine.result, expected, spec);
      if (v.pass) return { ok: true, run: mine.result, ms: mine.ms, verdict: v };
      best ??= v;
    }
    return { ok: true, run: mine.result, ms: mine.ms, verdict: best! };
  }

  visualize(sql: string): VizOutcome {
    const g = guardStatement(sql);
    if (!g.ok) return { ok: false, error: { kind: "blocked", title: g.title, explanation: g.explanation, suggestion: g.suggestion } };
    let final;
    try {
      final = this.exec.query(g.sql, LIMITS.displayRows);
    } catch (e) {
      return { ok: false, error: this.toError(e, g.sql) };
    }
    try {
      return { ok: true, final, viz: computeStages(g.sql, this.exec, { maxRows: LIMITS.vizRows, final }) };
    } catch (e) {
      return {
        ok: true,
        final,
        viz: { supported: false, reason: `The simulator hit an unexpected problem (${(e as Error).message}).` },
      };
    }
  }

  close() {
    this.db.close();
  }
}
