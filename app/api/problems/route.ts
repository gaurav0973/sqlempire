import { getSummaries } from "@/content/loader";
import { SECTIONS } from "@/content/schema";
import { contentResponse } from "@/lib/http";

/** The 50 problems as a list (no tables, no solutions), with the sections they are grouped in. */
export async function GET(request: Request) {
  return contentResponse(request, { sections: SECTIONS, problems: getSummaries() });
}
