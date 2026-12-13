import "server-only";
import { createHash } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { DatabaseNotConfigured } from "@/db/client";
import { CheckerBusy } from "@/engine/server-check";

/** Helpers shared by the API routes in app/api. */

/** Per-learner answers: private and never cached. */
export const NO_STORE = { "Cache-Control": "private, no-store" };

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: NO_STORE });

export const noContent = () => new NextResponse(null, { status: 204, headers: NO_STORE });

/** Thrown by a handler to answer with an error status; the route wrapper turns it into the response. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly body: { error: string } & Record<string, unknown>,
  ) {
    super(body.error);
  }
}

export const refuse = (status: number, error: string, extra?: Record<string, unknown>) =>
  new Refusal(status, { error, ...extra });

/** Turn a thrown error into a response, without leaking details. */
function failed(e: unknown, where: string) {
  if (e instanceof Refusal) return json(e.body, e.status);
  if (e instanceof DatabaseNotConfigured) return json({ error: "database_not_configured" }, 503);
  if (e instanceof CheckerBusy) return json({ error: "checker_busy" }, 503);
  console.error(where, e instanceof Error ? e.message : e);
  return json({ error: "server_error" }, 500);
}

/**
 * A route handler with its caller checked and its errors answered. `who` returns the caller's id or
 * throws a Refusal; `where` names the route in the log.
 */
export function route<C>(
  where: string,
  who: () => Promise<string>,
  handler: (request: Request, context: C, callerId: string) => Promise<Response>,
) {
  return async (request: Request, context: C): Promise<Response> => {
    try {
      return await handler(request, context, await who());
    } catch (e) {
      return failed(e, where);
    }
  };
}

/** A route anyone may call: it checks its own caller, but errors are answered the same way. */
export const publicRoute = <C>(
  where: string,
  handler: (request: Request, context: C) => Promise<Response>,
) => route(where, async () => "", handler);

/** The signed-in user's id. The proxy already refuses signed-out calls. */
async function signedInUser() {
  const { userId } = await auth();
  if (!userId) throw refuse(401, "unauthorized");
  return userId;
}

/** A route for a signed-in learner. The user id always comes from the session, never from the request. */
export const userRoute = <C>(
  where: string,
  handler: (request: Request, context: C, userId: string) => Promise<Response>,
) => route(where, signedInUser, handler);

/** The request's JSON body: at most `maxBytes` long and matching `schema`, or a 400/413. */
export async function readBody<S extends z.ZodType>(
  request: Request,
  maxBytes: number,
  schema: S,
): Promise<z.output<S>> {
  const text = await request.text();
  if (text.length > maxBytes) throw refuse(413, "too_large");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw refuse(400, "invalid_json");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw refuse(400, "invalid_body");
  return parsed.data;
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
