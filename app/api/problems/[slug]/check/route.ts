import { getProblem } from "@/content/loader";
import { recordProblemSubmission } from "@/db/progress";
import { runCheck } from "@/engine/server-check";
import {
  CheckRequestSchema,
  problemJob,
  toSubmission,
  type CheckResponse,
} from "@/lib/answer-check";
import { json, readBody, refuse, userRoute } from "@/lib/http";

/**
 * Check a query against the problem's reference solutions, on the server (the solutions never reach the
 * browser). With `submit: true` it is a submission: saved with its verdict, counted as an attempt, and a
 * pass marks the problem solved. Without it, it is the quiet check after Run and nothing is saved.
 */
export const POST = userRoute(
  "problem check",
  async (request, { params }: RouteContext<"/api/problems/[slug]/check">, userId) => {
    const { slug } = await params;
    const problem = getProblem(slug);
    if (!problem) throw refuse(404, "not_found");

    const { sql, submit, day } = await readBody(request, 20_000, CheckRequestSchema);

    const outcome = await runCheck(problemJob(problem, sql));
    if (!submit) return json(outcome satisfies CheckResponse);
    const submission = toSubmission(outcome, sql, day);
    const { firstSolve } = await recordProblemSubmission(userId, slug, submission);
    return json({ ...outcome, firstSolve } satisfies CheckResponse);
  },
);
