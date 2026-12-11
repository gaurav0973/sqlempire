import { NextResponse } from "next/server";
import { getAnnouncement } from "@/db/admin";

/** The site-wide message, if an admin switched one on. Public: it is shown to signed-out visitors too. */
export async function GET() {
  try {
    const a = await getAnnouncement();
    return NextResponse.json(
      { text: a.enabled && a.text ? a.text : null },
      { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } },
    );
  } catch {
    // No database (or it is down): no banner, and the site carries on.
    return NextResponse.json({ text: null });
  }
}
