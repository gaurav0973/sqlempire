import { getConcepts, getProblem, getPublicProblem, getSummaries } from "@/content/loader";
import { contentResponse, notFound } from "@/lib/http";

/**
 * One problem as the problem page shows it: the statement, tables, hints and concepts, and its
 * neighbours. Never the solutions: answers are checked by POST /api/problems/[slug]/check.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/problems/[slug]">) {
  const { slug } = await params;
  const problem = getPublicProblem(slug);
  if (!problem) return notFound();
  const all = getSummaries();
  const i = all.findIndex((p) => p.slug === slug);
  return contentResponse(request, {
    problem,
    concepts: getConcepts(getProblem(slug)!.concepts),
    prev: all[i - 1] ?? null,
    next: all[i + 1] ?? null,
  });
}
