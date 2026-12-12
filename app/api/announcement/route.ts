import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getAnnouncement } from "@/db/admin";

export const ANNOUNCEMENT_TAG = "announcement";
const cached = unstable_cache(getAnnouncement, ["announcement"], {
  tags: [ANNOUNCEMENT_TAG],
  revalidate: 300,
});

/** The site-wide message, if an admin switched one on. Public: it is shown to signed-out visitors too. */
export async function GET() {
  try {
    const a = await cached();
    return NextResponse.json(
      { text: a.enabled && a.text ? a.text : null },
      { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } },
    );
  } catch {
    // No database (or it is down): no banner, and the site carries on.
    return NextResponse.json({ text: null });
  }
}
