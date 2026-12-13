import { getLesson, getProblem } from "@/content/loader";
import { listRecentSubmissions, listSubmissions } from "@/db/progress";
import { json, refuse, userRoute } from "@/lib/http";

/**
 * The caller's latest submissions for one problem (`?problem=slug`) or one lesson (`?lesson=slug`),
 * newest first, or with `?recent=1` the latest across everything. `limit` is 1 to 50, 20 by default.
 */
export const GET = userRoute("submissions api", async (request, _context: unknown, userId) => {
  const q = new URL(request.url).searchParams;
  const limit = Math.min(50, Math.max(1, Number(q.get("limit")) || 20));
  if (q.get("recent")) return json({ submissions: await listRecentSubmissions(userId, limit) });
  const problem = q.get("problem");
  const lesson = q.get("lesson");
  const kind = problem ? "problem" : "lesson";
  const slug = problem ?? lesson;
  if (!slug || (problem && lesson)) throw refuse(400, "give problem or lesson");
  if (kind === "problem" ? !getProblem(slug) : !getLesson(slug)) throw refuse(404, "not_found");
  return json({ submissions: await listSubmissions(userId, kind, slug, limit) });
});
