import concepts from "@/content/concepts.json";
import { getCatches, getTheory } from "@/content/questions";
import { contentResponse, notFound } from "@/lib/http";

/**
 * The reading content as JSON. The concept glossary is a file in the repo (`content/concepts.json`). The
 * theory questions and the catches come from the database, where an admin edits them on the dashboard.
 */
const KINDS = ["theory", "interview", "concepts"] as const;

export async function GET(request: Request, { params }: RouteContext<"/api/content/[kind]">) {
  const { kind } = await params;
  if (!(KINDS as readonly string[]).includes(kind)) return notFound();
  if (kind === "theory") return contentResponse(request, await getTheory());
  if (kind === "interview") return contentResponse(request, await getCatches());
  return contentResponse(request, concepts);
}
