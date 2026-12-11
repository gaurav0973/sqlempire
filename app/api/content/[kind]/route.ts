import concepts from "@/content/concepts.json";
import interview from "@/content/interview.json";
import theory from "@/content/theory.json";
import { contentResponse, notFound } from "@/lib/http";

/**
 * The reading content (theory, interview catches, the concept glossary), as JSON. It lives in the repo's
 * `content/` files and is imported here, so nothing is read from disk at request time.
 */
const SOURCES = { theory, interview, concepts } as const;
type Kind = keyof typeof SOURCES;

const isKind = (k: string): k is Kind => Object.hasOwn(SOURCES, k);

export function generateStaticParams() {
  return Object.keys(SOURCES).map((kind) => ({ kind }));
}

export async function GET(request: Request, { params }: RouteContext<"/api/content/[kind]">) {
  const { kind } = await params;
  if (!isKind(kind)) return notFound();
  return contentResponse(request, SOURCES[kind]);
}
