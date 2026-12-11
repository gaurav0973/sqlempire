import { getLesson } from "@/content/loader";
import { recordLessonSubmission } from "@/db/progress";
import { runCheck } from "@/engine/server-check";
import { CheckRequestSchema, lessonJob, type CheckResponse } from "@/lib/answer-check";
import { failed, json, notFound, readJson, requireUser } from "@/lib/http";
import { dayOrToday } from "@/lib/progress-sync";

/**
 * Check a query against one lesson task's solution, on the server. `task` is 0-based. With
 * `submit: true` the check is saved, and a pass marks the task done; without it nothing is saved.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/lessons/[slug]/tasks/[task]/check">,
) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const { slug, task: taskParam } = await params;
  const lesson = getLesson(slug);
  const task = /^\d{1,2}$/.test(taskParam) ? Number(taskParam) : -1;
  if (!lesson || !lesson.tasks[task]) return notFound();

  const read = await readJson(request, 20_000);
  if ("response" in read) return read.response;
  const parsed = CheckRequestSchema.safeParse(read.body);
  if (!parsed.success) return json({ error: "invalid_body" }, 400);
  const { sql, submit, day } = parsed.data;

  try {
    const outcome = await runCheck(lessonJob(lesson, task, sql)!);
    if (submit)
      await recordLessonSubmission(user.userId, slug, task, {
        query: sql,
        pass: outcome.ok && outcome.verdict.pass,
        verdict: outcome.ok ? outcome.verdict.kind : "error",
        day: dayOrToday(day),
      });
    return json(outcome satisfies CheckResponse);
  } catch (e) {
    return failed(e, "lesson check");
  }
}
