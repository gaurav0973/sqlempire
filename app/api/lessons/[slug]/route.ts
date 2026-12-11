import { getLessonSummaries, getPublicLesson, getSummaries } from "@/content/loader";
import { contentResponse, notFound } from "@/lib/http";
import { getCatchesFor } from "@/content/questions";

/**
 * One lesson as the lesson page shows it: its teaching, tables and tasks (without their solutions),
 * the problems to practise on, the catches that go with it, and its neighbours.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/lessons/[slug]">) {
  const { slug } = await params;
  const lesson = getPublicLesson(slug);
  if (!lesson) return notFound();
  const all = getLessonSummaries();
  const i = all.findIndex((l) => l.slug === slug);
  const problems = getSummaries();
  return contentResponse(request, {
    lesson,
    practice: lesson.practice.map((s) => problems.find((p) => p.slug === s)).filter(Boolean),
    interview: await getCatchesFor(slug),
    prev: all[i - 1] ?? null,
    next: all[i + 1] ?? null,
  });
}
