import type { Metadata } from "next";
import { getLessonSummaries, getSummaries, loadLessons } from "@/content/loader";
import { Backdrop } from "@/ui/chai/backdrop";
import { ProfileView } from "@/ui/profile/profile-view";

export const metadata: Metadata = {
  title: "Your profile: streak, activity and progress",
  description:
    "Your learning streak, a year of activity, and how far you are through the lessons and problems.",
  robots: { index: false },
};

export default function ProfilePage() {
  return (
    <div className="relative">
      <Backdrop />
      <ProfileView
        problems={getSummaries()}
        lessons={getLessonSummaries()}
        taskCounts={loadLessons().map((l) => l.tasks.length)}
      />
    </div>
  );
}
