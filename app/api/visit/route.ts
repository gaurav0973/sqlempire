import { NextResponse, type NextRequest } from "next/server";
import { unstable_cache } from "next/cache";
import { addVisit, getVisits } from "@/db/visits";

const cached = unstable_cache(getVisits, ["visits"], { revalidate: 300 });
const NO_COUNT = { visits: null };
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor/i;

/** One counted visit per address every ten minutes, so a script cannot push the total up. Per server instance. */
const WINDOW_MS = 10 * 60 * 1000;
const seen = new Map<string, number>();
function tooSoon(address: string, now: number): boolean {
  if (seen.size > 5000) for (const [k, t] of seen) if (t < now) seen.delete(k);
  if ((seen.get(address) ?? 0) > now) return true;
  seen.set(address, now + WINDOW_MS);
  return false;
}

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
 * nothing about the visitor: no cookie, no address kept, only the total (an address is held in memory for ten
 * minutes, to stop one script counting many times). Robots and other sites are not counted.
 */
export async function POST(request: NextRequest) {
  const from = request.headers.get("sec-fetch-site");
  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (
    (from && from !== "same-origin") ||
    BOT.test(request.headers.get("user-agent") ?? "") ||
    tooSoon(address, Date.now())
  )
    return NextResponse.json({ visits: await getVisits().catch(() => null) });
  try {
    return NextResponse.json(
      { visits: await addVisit() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(NO_COUNT);
  }
}
