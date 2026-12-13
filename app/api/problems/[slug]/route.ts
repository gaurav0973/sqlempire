import { problemView } from "@/content/views";
import { contentResponse, notFound } from "@/lib/http";

/**
 * One problem as the problem page shows it: the statement, tables, hints and concepts, and its
 * neighbours. Never the solutions: answers are checked by POST /api/problems/[slug]/check.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/problems/[slug]">) {
  const { slug } = await params;
  const view = problemView(slug);
  return view ? contentResponse(request, view) : notFound();
}
