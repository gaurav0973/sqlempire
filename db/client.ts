import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/** Thrown when `DATABASE_URL` is not set, so a route can answer "not configured" instead of crashing. */
export class DatabaseNotConfigured extends Error {
  constructor() {
    super("DATABASE_URL is not set");
  }
}

const create = (url: string) => drizzle(neon(url), { schema });
let db: ReturnType<typeof create> | null = null;

/** The database, connected the first time it is asked for, so a build without the URL still works. */
export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfigured();
  return (db ??= create(url));
}
