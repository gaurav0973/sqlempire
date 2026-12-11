import { getProblem } from "@/content/loader";
import { recordProblemSubmission } from "@/db/progress";
import { runCheck } from "@/engine/server-check";
import { CheckRequestSchema, problemJob, type CheckResponse } from "@/lib/answer-check";
import { failed, json, notFound, readJson, requireUser } from "@/lib/http";
import { dayOrToday } from "@/lib/progress-sync";

/**
 * Check a query against the problem's reference solutions, on the server (the solutions never reach the
 * browser). With `submit: true` it is a submission: saved with its verdict, counted as an attempt, and a
 * pass marks the problem solved. Without it, it is the quiet check after Run and nothing is saved.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/problems/[slug]/check">,
) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const { slug } = await params;
  const problem = getProblem(slug);
  if (!problem) return notFound();

  const read = await readJson(request, 20_000);
  if ("response" in read) return read.response;
  const parsed = CheckRequestSchema.safeParse(read.body);
  if (!parsed.success) return json({ error: "invalid_body" }, 400);
  const { sql, submit, day } = parsed.data;

  try {
    const outcome = await runCheck(problemJob(problem, sql));
    if (!submit) return json(outcome satisfies CheckResponse);
    const pass = outcome.ok && outcome.verdict.pass;
    const { firstSolve } = await recordProblemSubmission(user.userId, slug, {
      query: sql,
      pass,
      verdict: outcome.ok ? outcome.verdict.kind : "error",
      day: dayOrToday(day),
    });
    return json({ ...outcome, firstSolve } satisfies CheckResponse);
  } catch (e) {
    return failed(e, "problem check");
  }
}
