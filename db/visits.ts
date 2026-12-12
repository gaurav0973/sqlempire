import "server-only";
import { sql } from "drizzle-orm";
import { rows } from "./raw";

const KEY = "visits";

/** How many visits the site has had. Stored as one counter in `site_settings`, so it needs no table of its own. */
export async function getVisits(): Promise<number> {
  const r = await rows<{ value: string }>(sql`select value from site_settings where key = ${KEY}`);
  return Number(r[0]?.value ?? 0) || 0;
}

/** Add one visit and return the new total. One statement, so two visits at once are both counted. */
export async function addVisit(): Promise<number> {
  const r = await rows<{ value: string }>(sql`
    insert into site_settings (key, value) values (${KEY}, '1')
    on conflict (key) do update
      set value = (site_settings.value::bigint + 1)::text, updated_at = now()
    returning value`);
  return Number(r[0]?.value ?? 0) || 0;
}
