/**
 * Checking an answer, as a pure function over sql.js: the server's check worker runs it (see
 * engine/check-worker.ts and engine/server-check.ts), and tests call it directly. A seeded database is
 * kept per problem or lesson, so a second check of the same one does not seed it again.
 */
import type { SqlJsStatic } from "sql.js";
import type { Table } from "@/content/schema";
import { LevelSession, type CheckSpec, type SessionMode } from "./session";
import type { CheckOutcome } from "./types";

export interface CheckJob {
  /** Names the seeded database to reuse, e.g. `problem:big-countries`. */
  key: string;
  tables: Table[];
  mode: SessionMode;
  sql: string;
  spec: CheckSpec;
}

/** At most this many seeded databases are kept; the oldest is closed first. */
const MAX_SESSIONS = 100;

export function createChecker(SQL: SqlJsStatic): (job: CheckJob) => CheckOutcome {
  const sessions = new Map<string, LevelSession>();
  return (job) => {
    let session = sessions.get(job.key);
    if (!session) {
      session = new LevelSession(SQL, job.tables, job.mode);
      sessions.set(job.key, session);
      if (sessions.size > MAX_SESSIONS) {
        const [oldest, s] = sessions.entries().next().value!;
        s.close();
        sessions.delete(oldest);
      }
    }
    return session.check(job.sql, job.spec);
  };
}
