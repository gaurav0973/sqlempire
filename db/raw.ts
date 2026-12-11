import "server-only";
import type { SQL } from "drizzle-orm";
import { getDb } from "./client";

/** Run a raw query and get its rows, whatever shape the driver answers in. */
export async function rows<T>(query: SQL): Promise<T[]> {
  const r = (await getDb().execute(query)) as unknown as { rows?: T[] } | T[];
  return Array.isArray(r) ? r : (r.rows ?? []);
}

/** True when a write failed because it would repeat something that must be unique. */
export function isDuplicate(e: unknown): boolean {
  for (
    let x = e as { code?: string; message?: string; cause?: unknown } | undefined, n = 0;
    x && n < 4;
    n++
  ) {
    if (x.code === "23505" || /duplicate key|_uq/.test(String(x.message))) return true;
    x = x.cause as typeof x;
  }
  return false;
}
