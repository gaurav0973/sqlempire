/// <reference lib="webworker" />
/**
 * The SQL sandbox. Runs sql.js (SQLite → WASM) off the main thread. Learner SQL only ever executes
 * here, against an in-memory, read-only database. The main thread enforces timeouts by terminating
 * this worker, so even an infinite query cannot freeze the page.
 */
import * as Comlink from "comlink";
import initSqlJs, { type SqlJsStatic } from "sql.js";
import type { Table } from "@/content/schema";
import { WASM_PATH } from "./database";
import { LevelSession, type CheckSpec, type SessionMode } from "./session";

let sqlPromise: Promise<SqlJsStatic> | null = null;
let session: LevelSession | null = null;
let sessionKey: string | null = null;

function getSql() {
  sqlPromise ??= initSqlJs({ locateFile: () => WASM_PATH });
  return sqlPromise;
}

function current(): LevelSession {
  if (!session) throw new Error("No problem loaded");
  return session;
}

const api = {
  async load(key: string, tables: Table[], mode?: SessionMode): Promise<void> {
    if (key === sessionKey && session) return;
    const SQL = await getSql();
    session?.close();
    session = new LevelSession(SQL, tables, mode);
    sessionKey = key;
  },
  run(sql: string) {
    return current().run(sql);
  },
  check(sql: string, spec: CheckSpec) {
    return current().check(sql, spec);
  },
  visualize(sql: string) {
    return current().visualize(sql);
  },
  ping() {
    return "pong" as const;
  },
};

export type WorkerApi = typeof api;
Comlink.expose(api);
