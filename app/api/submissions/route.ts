import { getLesson, getProblem } from "@/content/loader";
import { listSubmissions } from "@/db/progress";
import { failed, json, requireUser } from "@/lib/http";

/**
 * The caller's latest submissions for one problem (`?problem=slug`) or one lesson (`?lesson=slug`),
 * newest first. `limit` is 1 to 50, 20 by default.
 */
export async function GET(request: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const q = new URL(request.url).searchParams;
  const problem = q.get("problem");
  const lesson = q.get("lesson");
  const kind = problem ? "problem" : "lesson";
  const slug = problem ?? lesson;
  if (!slug || (problem && lesson)) return json({ error: "give problem or lesson" }, 400);
  if (kind === "problem" ? !getProblem(slug) : !getLesson(slug))
    return json({ error: "not_found" }, 404);
  const limit = Math.min(50, Math.max(1, Number(q.get("limit")) || 20));
  try {
    return json({ submissions: await listSubmissions(user.userId, kind, slug, limit) });
  } catch (e) {
    return failed(e, "submissions api");
  }
}
