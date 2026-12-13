import { getLessonSummaries, getSummaries, getTaskCounts } from "@/content/loader";
import { loadProgress, saveBadges } from "@/db/progress";
import { badgesFor, statsFor, withSaved } from "@/lib/gamify";
import { json, userRoute } from "@/lib/http";
import { dayOrToday } from "@/lib/progress-sync";
import { currentStreak } from "@/lib/streak";

/**
 * The caller's profile numbers, worked out on the server from what the database holds: the stats behind
 * the badges, the current streak, and every badge with when it was earned. Badges earned for the first
 * time are saved here. `?today=YYYY-MM-DD` is the learner's local date (streaks follow their calendar).
 */
export const GET = userRoute("profile api", async (request, _context: unknown, userId) => {
  const today = dayOrToday(new URL(request.url).searchParams.get("today"));
  const progress = await loadProgress(userId);
  const lessons = getLessonSummaries().map((l) => l.slug);
  const stats = statsFor(getSummaries(), lessons, getTaskCounts(), progress, today);
  const computed = badgesFor(stats);
  const saved = await saveBadges(
    userId,
    computed.filter((b) => b.earned).map((b) => b.id),
  );
  return json({
    today,
    stats,
    currentStreak: currentStreak(progress.activity, today),
    badges: withSaved(computed, saved),
  });
});
