import { z } from "zod";
import { getProblem } from "@/content/loader";
import { recordHints } from "@/db/progress";
import { failed, json, notFound, readJson, requireUser } from "@/lib/http";

const Body = z.object({ count: z.number().int().min(1).max(3) });

/**
 * Hand out a problem's first `count` hints and save that the learner has seen them. Hints are not part of
 * the problem page (the third one is the answer), so they reach the browser only through here, and the
 * count in the database is the real one. Asking for fewer than already revealed never lowers it.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/problems/[slug]/hints">,
) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const { slug } = await params;
  const problem = getProblem(slug);
  if (!problem) return notFound();
  const read = await readJson(request, 1000);
  if ("response" in read) return read.response;
  const parsed = Body.safeParse(read.body);
  if (!parsed.success) return json({ error: "invalid_body" }, 400);
  const { count } = parsed.data;
  try {
    await recordHints(user.userId, slug, count);
    return json({ hints: problem.hints.slice(0, count) });
  } catch (e) {
    return failed(e, "hints api");
  }
}
