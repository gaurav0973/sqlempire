import { contentResponse, notFound } from "@/lib/http";
import { lessonView } from "@/content/views";

/**
 * One lesson as the lesson page shows it: its teaching, tables and tasks (without their solutions),
 * the problems to practise on, the catches that go with it, and its neighbours.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/lessons/[slug]">) {
  const { slug } = await params;
  const view = await lessonView(slug);
  return view ? contentResponse(request, view) : notFound();
}
