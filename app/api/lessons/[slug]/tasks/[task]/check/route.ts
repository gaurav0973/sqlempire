import { getLesson } from "@/content/loader";
import { recordLessonSubmission } from "@/db/progress";
import { runCheck } from "@/engine/server-check";
import {
  CheckRequestSchema,
  lessonJob,
  toSubmission,
  type CheckResponse,
} from "@/lib/answer-check";
import { json, readBody, refuse, userRoute } from "@/lib/http";

/**
 * Check a query against one lesson task's solution, on the server. `task` is 0-based. With
 * `submit: true` the check is saved, and a pass marks the task done; without it nothing is saved.
 */
export const POST = userRoute(
  "lesson check",
  async (request, { params }: RouteContext<"/api/lessons/[slug]/tasks/[task]/check">, userId) => {
    const { slug, task: taskParam } = await params;
    const lesson = getLesson(slug);
    const task = /^\d{1,2}$/.test(taskParam) ? Number(taskParam) : -1;
    if (!lesson || !lesson.tasks[task]) throw refuse(404, "not_found");

    const { sql, submit, day } = await readBody(request, 20_000, CheckRequestSchema);

    const outcome = await runCheck(lessonJob(lesson, task, sql)!);
    if (submit) await recordLessonSubmission(userId, slug, task, toSubmission(outcome, sql, day));
    return json(outcome satisfies CheckResponse);
  },
);
