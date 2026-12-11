import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import known from "@/content/generated/slugs.json";
import { DatabaseNotConfigured } from "@/db/client";
import { clearProgress, loadProgress, saveDelta } from "@/db/progress";
import { badActivity, DeltaSchema, MAX_BODY_BYTES, unknownContent } from "@/lib/progress-sync";

/** The signed-in learner's saved progress. Every answer is private to them and never cached. */
const NO_STORE = { "Cache-Control": "private, no-store" };

const json = (body: unknown, status: number) =>
  NextResponse.json(body, { status, headers: NO_STORE });

function failed(e: unknown) {
  if (e instanceof DatabaseNotConfigured) return json({ error: "database_not_configured" }, 503);
  console.error("progress api", e instanceof Error ? e.message : e);
  return json({ error: "server_error" }, 500);
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return json({ error: "unauthorized" }, 401);
  try {
    return json(await loadProgress(userId), 200);
  } catch (e) {
    return failed(e);
  }
}

export async function PATCH(request: Request) {
  const { userId } = await auth();
  if (!userId) return json({ error: "unauthorized" }, 401);

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json({ error: "too_large" }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const parsed = DeltaSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid_body" }, 400);
  const unknown = unknownContent(parsed.data, known);
  if (unknown) return json({ error: "unknown_content", detail: unknown }, 400);
  const implausible = badActivity(parsed.data);
  if (implausible) return json({ error: "invalid_activity", detail: implausible }, 400);

  try {
    await saveDelta(userId, parsed.data);
    return new NextResponse(null, { status: 204, headers: NO_STORE });
  } catch (e) {
    return failed(e);
  }
}

export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return json({ error: "unauthorized" }, 401);
  try {
    await clearProgress(userId);
    return new NextResponse(null, { status: 204, headers: NO_STORE });
  } catch (e) {
    return failed(e);
  }
}
