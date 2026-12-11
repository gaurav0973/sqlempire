import type { Metadata } from "next";
import { getLessonSummaries, loadInterview } from "@/content/loader";
import { Backdrop } from "@/ui/chai/backdrop";
import { InterviewList } from "@/ui/interview/interview-list";

export const metadata: Metadata = {
  title: "SQL catches: the interview questions that trip people up, with short answers",
  description:
    "The SQL questions interviewers ask, grouped by topic: NULL, joins, GROUP BY, subqueries, window functions and more. Each has a short answer and a lesson to practise it on a live canvas.",
  alternates: { canonical: "/interview" },
};

export default function InterviewPage() {
  return (
    <div className="relative">
      <Backdrop />
      <InterviewList lessons={getLessonSummaries()} questions={loadInterview()} />
    </div>
  );
}
