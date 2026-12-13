import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { deleteUser } from "@/db/progress";
import { json, publicRoute, refuse } from "@/lib/http";

/**
 * Clerk's webhook. When someone deletes their account, every row saved for them is removed (the progress
 * tables cascade from `users`). Signed by Clerk (Svix) with CLERK_WEBHOOK_SIGNING_SECRET; an unsigned or
 * badly signed call gets 400. Public in proxy.ts, since Clerk calls it without a session.
 */
export const POST = publicRoute("clerk webhook", async (request) => {
  let event;
  try {
    event = await verifyWebhook(request as NextRequest);
  } catch {
    throw refuse(400, "invalid_signature");
  }
  if (event.type !== "user.deleted" || !event.data.id)
    return json({ ok: true, ignored: event.type });
  await deleteUser(event.data.id);
  return json({ ok: true });
});
