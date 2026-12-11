import known from "@/content/generated/slugs.json";
import { clearProgress, loadProgress, saveDelta } from "@/db/progress";
import { failed, json, noContent, readJson, requireUser } from "@/lib/http";
import { badActivity, DeltaSchema, MAX_BODY_BYTES, unknownContent } from "@/lib/progress-sync";

/**
 * The signed-in learner's saved progress. Every answer is private to them and never cached.
 *
 * PATCH saves what the browser changed (query, attempts, hints, daily counts). It cannot mark a problem
 * solved or a lesson task passed: only the check routes do that, after checking the answer on the server.
 */
export async function GET() {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    return json(await loadProgress(user.userId));
  } catch (e) {
    return failed(e, "progress api");
  }
}

export async function PATCH(request: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;

  const read = await readJson(request, MAX_BODY_BYTES);
  if ("response" in read) return read.response;
  const parsed = DeltaSchema.safeParse(read.body);
  if (!parsed.success) return json({ error: "invalid_body" }, 400);
  const unknown = unknownContent(parsed.data, known);
  if (unknown) return json({ error: "unknown_content", detail: unknown }, 400);
  const implausible = badActivity(parsed.data);
  if (implausible) return json({ error: "invalid_activity", detail: implausible }, 400);

  try {
    await saveDelta(user.userId, parsed.data);
    return noContent();
  } catch (e) {
    return failed(e, "progress api");
  }
}

export async function DELETE() {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    await clearProgress(user.userId);
    return noContent();
  } catch (e) {
    return failed(e, "progress api");
  }
}
