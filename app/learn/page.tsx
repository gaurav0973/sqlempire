import type { Metadata } from "next";
import { loadLessons, getLessonSummaries } from "@/content/loader";
import { Backdrop } from "@/ui/chai/backdrop";
import { LessonList } from "@/ui/learn/lesson-list";

export const metadata: Metadata = {
  title: "Learn SQL: short visual lessons, one idea at a time",
  description:
    "From SELECT to window functions in 19 short lessons, each on a tiny database, with a live canvas that shows your query running. Free, no sign-up.",
  alternates: { canonical: "/learn" },
};

export default function LearnPage() {
  return (
    <div className="relative">
      <Backdrop />
      <LessonList
        lessons={getLessonSummaries()}
        taskCounts={loadLessons().map((l) => l.tasks.length)}
      />
    </div>
  );
}
