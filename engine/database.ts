import type { Database, SqlJsStatic, SqlValue as SqlJsValue } from "sql.js";
import type { Table } from "@/content/schema";
import type { Executor, ResultSet, SqlValue } from "./types";

export const SQLJS_VERSION = "1.17.0";
export const WASM_PATH = `/sqljs/sql-wasm-${SQLJS_VERSION}.wasm`;

const quoteIdent = (s: string) => `"${s.replace(/"/g, '""')}"`;

function literal(v: SqlValue): string {
  if (v === null) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  return `'${v.replace(/'/g, "''")}'`;
}

/** DDL + seed statements for a set of tables. */
export function buildSeedSql(tables: Table[]): string {
  const out: string[] = [];
  for (const t of tables) {
    const cols = t.columns.map((c) => {
      const type = c.type === "DATE" ? "TEXT" : c.type;
      let def = `${quoteIdent(c.name)} ${type}`;
      if (c.pk) def += " PRIMARY KEY";
      if (!c.nullable && !c.pk) def += " NOT NULL";
      if (c.references) def += ` REFERENCES ${quoteIdent(c.references.table)}(${quoteIdent(c.references.column)})`;
      return def;
    });
    out.push(`CREATE TABLE ${quoteIdent(t.name)} (${cols.join(", ")});`);
    for (let i = 0; i < t.rows.length; i += 200) {
      const chunk = t.rows.slice(i, i + 200);
      out.push(
        `INSERT INTO ${quoteIdent(t.name)} VALUES ${chunk.map((r) => `(${r.map(literal).join(", ")})`).join(", ")};`,
      );
    }
  }
  return out.join("\n");
}

/** Cache compiled regexes; bounded so a learner can't grow memory unboundedly. */
const regexCache = new Map<string, RegExp>();
function getRegex(pattern: string): RegExp {
  let re = regexCache.get(pattern);
  if (!re) {
    re = new RegExp(pattern);
    if (regexCache.size > 200) regexCache.clear();
    regexCache.set(pattern, re);
  }
  return re;
}

/** Create an in-memory database for a level, seeded and then locked read-only. */
export function createLevelDatabase(SQL: SqlJsStatic, tables: Table[]): Database {
  const db = new SQL.Database();
  db.run("PRAGMA foreign_keys = OFF;");
  db.exec(buildSeedSql(tables));
  // SQLite's REGEXP operator calls a user function named regexp(pattern, value).
  db.create_function("regexp", (pattern: SqlJsValue, value: SqlJsValue) => {
    if (pattern === null || value === null) return null;
    return getRegex(String(pattern)).test(String(value)) ? 1 : 0;
  });
  // Defense in depth: even if a write statement got past the guard, SQLite refuses it.
  db.run("PRAGMA query_only = ON;");
  return db;
}

function normalize(v: SqlJsValue): SqlValue {
  if (v === null || typeof v === "string" || typeof v === "number") return v;
  if (typeof v === "bigint") return Number(v);
  if (v instanceof Uint8Array) return `<blob ${v.length} bytes>`;
  return String(v);
}

/** Run one statement, stepping row by row so the output cap is enforced without materializing everything. */
export function queryCapped(db: Database, sql: string, maxRows: number): ResultSet {
  const stmt = db.prepare(sql);
  try {
    const columns = stmt.getColumnNames();
    const rows: SqlValue[][] = [];
    let truncated = false;
    while (stmt.step()) {
      if (rows.length >= maxRows) {
        truncated = true;
        break;
      }
      rows.push(stmt.get().map(normalize));
    }
    return { columns, rows, truncated };
  } finally {
    stmt.free();
  }
}

export function createExecutor(db: Database): Executor {
  return { query: (sql, maxRows) => queryCapped(db, sql, maxRows) };
}
