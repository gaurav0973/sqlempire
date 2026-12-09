/**
 * A problem session: one seeded, read-only SQLite database plus the operations the UI needs.
 * Pure TypeScript over sql.js, so it runs identically inside the Web Worker and in Node tests.
 *
 * Most problems are queries. A "mutation" problem (Delete Duplicate Emails) asks for a DELETE: each
 * statement then runs on a short-lived writable copy, and its result is `checkQuery` run afterwards.
 */
import type { Database, SqlJsStatic } from "sql.js";
import type { Table } from "@/content/schema";
import { computeStages, matchConsuming } from "@/visualizer/compute";
import type { Viz, VizOutcome } from "@/visualizer/types";
import { createExecutor, createLevelDatabase } from "./database";
import { friendlyError } from "./errors";
import { guardStatement } from "./guard";
import { compareResults } from "./validator";
import {
  LIMITS,
  type CheckOutcome,
  type Executor,
  type FriendlyError,
  type ResultSet,
  type RunOutcome,
  type SchemaInfo,
} from "./types";

export interface CheckSpec {
  solutions: string[];
  orderMatters: boolean;
  checkColumnNames: boolean;
}

export type SessionMode = { kind: "query" } | { kind: "mutation"; checkQuery: string };

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

export class LevelSession {
  readonly db: Database;
  readonly exec: Executor;
  readonly schema: SchemaInfo;
  private readonly mode: SessionMode;

  constructor(
    private readonly SQL: SqlJsStatic,
    private readonly tables: Table[],
    mode: SessionMode = { kind: "query" },
  ) {
    this.mode = mode;
    this.db = createLevelDatabase(SQL, tables);
    this.exec = createExecutor(this.db);
    this.schema = {
      tables: tables.map((t) => ({ name: t.name, columns: t.columns.map((c) => c.name) })),
    };
  }

  private toError(e: unknown, sql: string): FriendlyError {
    return friendlyError(e instanceof Error ? e.message : String(e), sql, this.schema);
  }

  /** Run a DELETE on a fresh writable copy and return what `checkQuery` sees afterwards. */
  private mutate(sql: string, maxRows: number): ResultSet {
    if (this.mode.kind !== "mutation") throw new Error("not a mutation problem");
    const scratch = createLevelDatabase(this.SQL, this.tables, { writable: true });
    try {
      scratch.run(sql);
      return createExecutor(scratch).query(this.mode.checkQuery, maxRows);
    } finally {
      scratch.close();
    }
  }

  /** Run trusted reference SQL (no guard). */
  private reference(sql: string, maxRows: number): ResultSet {
    return this.mode.kind === "mutation"
      ? this.mutate(sql, maxRows)
      : this.exec.query(sql, maxRows);
  }

  run(sql: string, maxRows: number = LIMITS.displayRows): RunOutcome {
    const g = guardStatement(sql, { mode: this.mode.kind });
    if (!g.ok)
      return {
        ok: false,
        error: {
          kind: "blocked",
          title: g.title,
          explanation: g.explanation,
          suggestion: g.suggestion,
        },
      };
    const t0 = now();
    try {
      const result =
        this.mode.kind === "mutation"
          ? this.mutate(g.sql, maxRows)
          : this.exec.query(g.sql, maxRows);
      return { ok: true, result, ms: Math.round(now() - t0) };
    } catch (e) {
      return { ok: false, error: this.toError(e, g.sql) };
    }
  }

  check(sql: string, spec: CheckSpec): CheckOutcome {
    const mine = this.run(sql, LIMITS.validateRows);
    if (!mine.ok) return mine;
    let best: ReturnType<typeof compareResults> | undefined;
    for (const sol of spec.solutions) {
      let expected;
      try {
        expected = this.reference(sol, LIMITS.validateRows);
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
    const g = guardStatement(sql, { mode: this.mode.kind });
    if (!g.ok)
      return {
        ok: false,
        error: {
          kind: "blocked",
          title: g.title,
          explanation: g.explanation,
          suggestion: g.suggestion,
        },
      };
    let final;
    try {
      final =
        this.mode.kind === "mutation"
          ? this.mutate(g.sql, LIMITS.displayRows)
          : this.exec.query(g.sql, LIMITS.displayRows);
    } catch (e) {
      return { ok: false, error: this.toError(e, g.sql) };
    }
    try {
      const viz =
        this.mode.kind === "mutation"
          ? this.deleteStages(g.sql, final)
          : computeStages(g.sql, this.exec, { maxRows: LIMITS.vizRows, final });
      return { ok: true, final, viz };
    } catch (e) {
      return {
        ok: true,
        final,
        viz: {
          supported: false,
          reason: `The simulator hit an unexpected problem (${(e as Error).message}).`,
        },
      };
    }
  }

  /** DELETE: the table before, which rows the statement removes, and the table after. */
  private deleteStages(sql: string, after: ResultSet): Viz {
    if (this.mode.kind !== "mutation") throw new Error("not a mutation problem");
    const before = this.exec.query(this.mode.checkQuery, LIMITS.vizRows);
    const match = matchConsuming(before.rows, after.rows);
    const kept = before.rows.map(() => false);
    for (const i of match) if (i >= 0) kept[i] = true;
    const removed = kept.filter((k) => !k).length;
    const whereAt = sql.search(/\bwhere\b/i);
    return {
      supported: true,
      stages: [
        {
          id: "source",
          kind: "source",
          clause: "FROM",
          name: this.tables[0]?.name,
          explanation: `Start with all ${before.rows.length} rows of the table.`,
          table: before,
        },
        {
          id: "delete",
          kind: "where",
          clause: "DELETE",
          explanation: `DELETE removed ${removed} of ${before.rows.length} rows and kept the rest.`,
          range: whereAt >= 0 ? [whereAt, sql.length] : undefined,
          input: before,
          kept,
          output: after,
          keptCount: before.rows.length - removed,
          totalCount: before.rows.length,
        },
        {
          id: "result",
          kind: "result",
          clause: "RESULT",
          explanation: "The table after the DELETE.",
          table: after,
        },
      ],
    };
  }

  close() {
    this.db.close();
  }
}
