import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { deleteUser } from "@/db/progress";
import { failed, json } from "@/lib/http";

/**
 * Clerk's webhook. When someone deletes their account, every row saved for them is removed (the progress
 * tables cascade from `users`). Signed by Clerk (Svix) with CLERK_WEBHOOK_SIGNING_SECRET; an unsigned or
 * badly signed call gets 400. Public in proxy.ts, since Clerk calls it without a session.
 */
export async function POST(request: NextRequest) {
  let event;
  try {
    event = await verifyWebhook(request);
  } catch {
    return json({ error: "invalid_signature" }, 400);
  }
  if (event.type !== "user.deleted" || !event.data.id)
    return json({ ok: true, ignored: event.type });
  try {
    await deleteUser(event.data.id);
    return json({ ok: true });
  } catch (e) {
    return failed(e, "clerk webhook");
  }
}
