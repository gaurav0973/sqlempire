import type { Metadata } from "next";
import { getLessonSummaries, getSummaries } from "@/content/loader";
import { Backdrop } from "@/ui/chai/backdrop";
import { ProblemList } from "@/ui/problem-list";

export const metadata: Metadata = {
  title: "All 50 problems: the LeetCode Top SQL 50, visualised",
  description:
    "Select, joins, aggregates, grouping, subqueries, window functions and string functions: all 50 problems of the Top SQL 50, each with a step-by-step query visualizer.",
  alternates: { canonical: "/problems" },
};

export default function ProblemsPage() {
  return (
    <div className="relative">
      <Backdrop />
      <ProblemList problems={getSummaries()} lessons={getLessonSummaries()} />
    </div>
  );
}
