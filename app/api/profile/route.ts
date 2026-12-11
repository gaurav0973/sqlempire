import { getLessonSummaries, getSummaries, getTaskCounts } from "@/content/loader";
import { loadProgress, saveBadges } from "@/db/progress";
import { badgesFor, statsFor, withSaved } from "@/lib/gamify";
import { failed, json, requireUser } from "@/lib/http";
import { dayOrToday } from "@/lib/progress-sync";
import { currentStreak } from "@/lib/streak";

/**
 * The caller's profile numbers, worked out on the server from what the database holds: the stats behind
 * the badges, the current streak, and every badge with when it was earned. Badges earned for the first
 * time are saved here. `?today=YYYY-MM-DD` is the learner's local date (streaks follow their calendar).
 */
export async function GET(request: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const today = dayOrToday(new URL(request.url).searchParams.get("today"));
  try {
    const progress = await loadProgress(user.userId);
    const lessons = getLessonSummaries().map((l) => l.slug);
    const stats = statsFor(getSummaries(), lessons, getTaskCounts(), progress, today);
    const computed = badgesFor(stats);
    const saved = await saveBadges(
      user.userId,
      computed.filter((b) => b.earned).map((b) => b.id),
    );
    return json({
      today,
      stats,
      currentStreak: currentStreak(progress.activity, today),
      badges: withSaved(computed, saved),
    });
  } catch (e) {
    return failed(e, "profile api");
  }
}
