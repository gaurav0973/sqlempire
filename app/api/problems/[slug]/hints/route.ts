import { z } from "zod";
import { getProblem } from "@/content/loader";
import { recordHints } from "@/db/progress";
import { json, readBody, refuse, userRoute } from "@/lib/http";

const Body = z.object({ count: z.number().int().min(1).max(3) });

/**
 * Hand out a problem's first `count` hints and save that the learner has seen them. Hints are not part of
 * the problem page (the third one is the answer), so they reach the browser only through here, and the
 * count in the database is the real one. Asking for fewer than already revealed never lowers it.
 */
export const POST = userRoute(
  "hints api",
  async (request, { params }: RouteContext<"/api/problems/[slug]/hints">, userId) => {
    const { slug } = await params;
    const problem = getProblem(slug);
    if (!problem) throw refuse(404, "not_found");
    const parsed = await readBody(request, 1000, Body);
    const { count } = parsed;
    await recordHints(userId, slug, count);
    return json({ hints: problem.hints.slice(0, count) });
  },
);
