import { NextResponse, type NextRequest } from "next/server";
import { unstable_cache } from "next/cache";
import { addVisit, getVisits } from "@/db/visits";

const cached = unstable_cache(getVisits, ["visits"], { revalidate: 300 });
const NO_COUNT = { visits: null };
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor/i;

/** The visit total, for the footer. Public. Cached for five minutes. */
export async function GET() {
  try {
    return NextResponse.json(
      { visits: await cached() },
      { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } },
    );
  } catch {
    return NextResponse.json(NO_COUNT);
  }
}

/**
 * Count one visit. The page sends this once per browser session, so reloading does not add to it. It keeps
 * nothing about the visitor: no cookie, no address, only the total. Robots and other sites are not counted.
 */
export async function POST(request: NextRequest) {
  const from = request.headers.get("sec-fetch-site");
  if ((from && from !== "same-origin") || BOT.test(request.headers.get("user-agent") ?? ""))
    return NextResponse.json({ visits: await cached().catch(() => null) });
  try {
    return NextResponse.json(
      { visits: await addVisit() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(NO_COUNT);
  }
}
