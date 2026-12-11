import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import concepts from "@/content/concepts.json";
import interview from "@/content/interview.json";
import theory from "@/content/theory.json";

/**
 * The reading content, as JSON. It lives in the repo's `content/` files (so it is reviewed, versioned and
 * checked at build time like the problems) and is imported here, so nothing is read from disk at request
 * time. Signed-in only, like the rest of the site (see proxy.ts).
 */
const SOURCES = { theory, interview, concepts } as const;
type Kind = keyof typeof SOURCES;

const isKind = (k: string): k is Kind => Object.hasOwn(SOURCES, k);

export function generateStaticParams() {
  return Object.keys(SOURCES).map((kind) => ({ kind }));
}

export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!isKind(kind)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = JSON.stringify(SOURCES[kind]);
  const etag = `"${createHash("sha1").update(body).digest("base64url")}"`;
  // Content changes only with a deploy, so the browser may reuse it for a while and then check cheaply.
  const headers = {
    ETag: etag,
    "Cache-Control": "private, max-age=300, stale-while-revalidate=3600",
    "Content-Type": "application/json; charset=utf-8",
  };
  if (request.headers.get("if-none-match") === etag)
    return new NextResponse(null, { status: 304, headers });
  return new NextResponse(body, { status: 200, headers });
}
