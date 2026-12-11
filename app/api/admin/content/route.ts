import { badgeCounts, problemStats, taskStats } from "@/db/admin";
import {
  getLessonSummaries,
  getSummaries,
  loadInterview,
  loadLessons,
  loadTheory,
} from "@/content/loader";
import { ALL_BADGES } from "@/lib/admin-badges";
import { requireAdmin } from "@/lib/admin-server";
import { failed, json } from "@/lib/http";

/**
 * How each problem, lesson and badge is doing, next to what the content files hold. The content itself
 * lives in the repo (content/), so it is read here and changed there, not from the dashboard.
 */
export async function GET() {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  try {
    const [stats, tasks, badges] = await Promise.all([problemStats(), taskStats(), badgeCounts()]);
    const bySlug = new Map(stats.map((s) => [s.slug, s]));
    const lessons = loadLessons();
    return json({
      counts: {
        problems: getSummaries().length,
        lessons: getLessonSummaries().length,
        tasks: lessons.reduce((n, l) => n + l.tasks.length, 0),
        theory: loadTheory().length,
        catches: loadInterview().length,
      },
      problems: getSummaries().map((p) => ({
        slug: p.slug,
        id: p.id,
        title: p.title,
        difficulty: p.difficulty,
        section: p.section,
        stats: bySlug.get(p.slug) ?? null,
      })),
      lessons: lessons.map((l) => ({
        slug: l.slug,
        id: l.id,
        title: l.title,
        tasks: l.tasks.map((_, i) => ({
          task: i,
          passed: tasks.find((t) => t.lesson === l.slug && t.task === i)?.passed ?? 0,
        })),
      })),
      badges: ALL_BADGES.map((b) => ({
        ...b,
        earned: badges.find((x) => x.id === b.id)?.count ?? 0,
      })),
    });
  } catch (e) {
    return failed(e, "admin content");
  }
}
