import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb } from "./client";
import { siteSettings } from "./schema";

/** The site-wide message an admin can switch on, kept as one row of `site_settings`. */
export interface Announcement {
  text: string;
  enabled: boolean;
}

/** The cache tag of the public copy: revalidate it after saving. */
export const ANNOUNCEMENT_TAG = "announcement";

const KEY = "announcement";

export async function getAnnouncement(): Promise<Announcement> {
  const [row] = await getDb().select().from(siteSettings).where(eq(siteSettings.key, KEY));
  if (!row) return { text: "", enabled: false };
  try {
    const v = JSON.parse(row.value) as Partial<Announcement>;
    return { text: String(v.text ?? ""), enabled: Boolean(v.enabled) };
  } catch {
    return { text: "", enabled: false };
  }
}

export async function setAnnouncement(a: Announcement, adminId: string): Promise<void> {
  const value = JSON.stringify(a);
  await getDb()
    .insert(siteSettings)
    .values({ key: KEY, value, updatedBy: adminId })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { value, updatedBy: adminId, updatedAt: sql`now()` },
    });
}
