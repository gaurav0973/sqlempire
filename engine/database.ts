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
      if (c.references)
        def += ` REFERENCES ${quoteIdent(c.references.table)}(${quoteIdent(c.references.column)})`;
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

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Parse 'YYYY-MM-DD[ HH:MM[:SS]]' into parts, or null. */
function dateParts(
  v: SqlJsValue,
): { y: number; m: number; d: number; hh: number; mi: number; ss: number } | null {
  if (v === null || v === undefined) return null;
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  return { y: +m[1]!, m: +m[2]!, d: +m[3]!, hh: +(m[4] ?? 0), mi: +(m[5] ?? 0), ss: +(m[6] ?? 0) };
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/**
 * A few MySQL functions that LeetCode solutions use often, so answers carry over unchanged.
 * SQLite already has IF, IIF, IFNULL, CONCAT, SUBSTRING, ROUND, UPPER, LOWER and GROUP_CONCAT
 * (see docs/engine.md).
 */
function registerMysqlCompat(db: Database) {
  db.create_function("datediff", (a: SqlJsValue, b: SqlJsValue) => {
    const x = dateParts(a);
    const y = dateParts(b);
    if (!x || !y) return null;
    return Math.round((Date.UTC(x.y, x.m - 1, x.d) - Date.UTC(y.y, y.m - 1, y.d)) / 86_400_000);
  });
  db.create_function("date_format", (v: SqlJsValue, fmt: SqlJsValue) => {
    const p = dateParts(v);
    if (!p || fmt === null) return null;
    return String(fmt).replace(/%([a-zA-Z%])/g, (_, c: string) => {
      switch (c) {
        case "Y":
          return String(p.y);
        case "y":
          return pad(p.y % 100);
        case "m":
          return pad(p.m);
        case "c":
          return String(p.m);
        case "d":
          return pad(p.d);
        case "e":
          return String(p.d);
        case "M":
          return MONTHS[p.m - 1] ?? "";
        case "b":
          return (MONTHS[p.m - 1] ?? "").slice(0, 3);
        case "H":
          return pad(p.hh);
        case "i":
          return pad(p.mi);
        case "s":
        case "S":
          return pad(p.ss);
        case "%":
          return "%";
        default:
          return c;
      }
    });
  });
  db.create_function("year", (v: SqlJsValue) => dateParts(v)?.y ?? null);
  db.create_function("month", (v: SqlJsValue) => dateParts(v)?.m ?? null);
  db.create_function("day", (v: SqlJsValue) => dateParts(v)?.d ?? null);
  db.create_function("char_length", (v: SqlJsValue) => (v === null ? null : [...String(v)].length));
}

/**
 * Create an in-memory database for a problem, seeded and then (unless `writable`) locked read-only.
 * Writable databases are short-lived copies used for DELETE problems.
 */
export function createLevelDatabase(
  SQL: SqlJsStatic,
  tables: Table[],
  opts: { writable?: boolean } = {},
): Database {
  const db = new SQL.Database();
  db.run("PRAGMA foreign_keys = OFF;");
  db.exec(buildSeedSql(tables));
  // SQLite's REGEXP operator calls a user function named regexp(pattern, value).
  db.create_function("regexp", (pattern: SqlJsValue, value: SqlJsValue) => {
    if (pattern === null || value === null) return null;
    return getRegex(String(pattern)).test(String(value)) ? 1 : 0;
  });
  registerMysqlCompat(db);
  // Defense in depth: even if a write statement got past the guard, SQLite refuses it.
  if (!opts.writable) db.run("PRAGMA query_only = ON;");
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
