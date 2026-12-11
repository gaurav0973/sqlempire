import "server-only";
import { createHash } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { DatabaseNotConfigured } from "@/db/client";
import { CheckerBusy } from "@/engine/server-check";

/** Helpers shared by the API routes in app/api. */

/** Per-learner answers: private and never cached. */
export const NO_STORE = { "Cache-Control": "private, no-store" };

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: NO_STORE });

export const noContent = () => new NextResponse(null, { status: 204, headers: NO_STORE });

/** The signed-in user's id, or a 401 response to return. The proxy already refuses signed-out calls. */
export async function requireUser(): Promise<{ userId: string } | { response: NextResponse }> {
  const { userId } = await auth();
  return userId ? { userId } : { response: json({ error: "unauthorized" }, 401) };
}

/** Turn an unexpected failure into a response, without leaking details. */
export function failed(e: unknown, where: string) {
  if (e instanceof DatabaseNotConfigured) return json({ error: "database_not_configured" }, 503);
  if (e instanceof CheckerBusy) return json({ error: "checker_busy" }, 503);
  console.error(where, e instanceof Error ? e.message : e);
  return json({ error: "server_error" }, 500);
}

/** Read a JSON body of at most `maxBytes`, or a 400/413 response to return. */
export async function readJson(
  request: Request,
  maxBytes: number,
): Promise<{ body: unknown } | { response: NextResponse }> {
  const text = await request.text();
  if (text.length > maxBytes) return { response: json({ error: "too_large" }, 413) };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { response: json({ error: "invalid_json" }, 400) };
  }
}

/**
 * Content from the repo's files, as JSON. It changes only with a deploy, so the browser may reuse it for a
 * while and then check cheaply with the ETag. Private because the whole site needs sign-in.
 */
export function contentResponse(request: Request, data: unknown) {
  const body = JSON.stringify(data);
  const etag = `"${createHash("sha1").update(body).digest("base64url")}"`;
  const headers = {
    ETag: etag,
    "Cache-Control": "private, max-age=300, stale-while-revalidate=3600",
    "Content-Type": "application/json; charset=utf-8",
  };
  if (request.headers.get("if-none-match") === etag)
    return new NextResponse(null, { status: 304, headers });
  return new NextResponse(body, { status: 200, headers });
}

export const notFound = () => json({ error: "not_found" }, 404);
