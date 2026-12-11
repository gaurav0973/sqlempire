import { getLessonSummaries, getTaskCounts } from "@/content/loader";
import { contentResponse } from "@/lib/http";

/** The Learn lessons as a list, each with how many tasks it has. */
export async function GET(request: Request) {
  const counts = getTaskCounts();
  return contentResponse(request, {
    lessons: getLessonSummaries().map((l, i) => ({ ...l, tasks: counts[i]! })),
  });
}
