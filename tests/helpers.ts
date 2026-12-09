import initSqlJs, { type SqlJsStatic } from "sql.js";
import type { Table } from "@/content/schema";
import { LevelSession } from "@/engine/session";

let sql: Promise<SqlJsStatic> | null = null;
export const getSql = () => (sql ??= initSqlJs());

export async function session(tables: Table[]) {
  return new LevelSession(await getSql(), tables);
}

export function table(name: string, cols: string, rows: (string | number | null)[][]): Table {
  return {
    name,
    description: name,
    columns: cols.split(",").map((c) => {
      const [n, t = "TEXT"] = c.trim().split(":");
      return { name: n!, type: t as "TEXT" | "INTEGER" | "REAL", nullable: true };
    }),
    rows,
  };
}
