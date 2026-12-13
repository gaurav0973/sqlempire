import known from "@/content/generated/slugs.json";
import { clearProgress, loadProgress, saveDelta } from "@/db/progress";
import { json, noContent, readBody, userRoute } from "@/lib/http";
import { badActivity, DeltaSchema, MAX_BODY_BYTES, unknownContent } from "@/lib/progress-sync";

/**
 * The signed-in learner's saved progress. Every answer is private to them and never cached.
 *
 * PATCH saves what the browser changed (query, attempts, hints, daily counts). It cannot mark a problem
 * solved or a lesson task passed: only the check routes do that, after checking the answer on the server.
 */
export const GET = userRoute("progress api", async (_, _context: unknown, userId) => {
  return json(await loadProgress(userId));
});

export const PATCH = userRoute("progress api", async (request, _context: unknown, userId) => {
  const parsed = await readBody(request, MAX_BODY_BYTES, DeltaSchema);
  const unknown = unknownContent(parsed, known);
  if (unknown) return json({ error: "unknown_content", detail: unknown }, 400);
  const implausible = badActivity(parsed);
  if (implausible) return json({ error: "invalid_activity", detail: implausible }, 400);

  await saveDelta(userId, parsed);
  return noContent();
});

export const DELETE = userRoute("progress api", async (_, _context: unknown, userId) => {
  await clearProgress(userId);
  return noContent();
});
