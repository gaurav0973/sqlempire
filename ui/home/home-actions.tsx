"use client";
import Link from "next/link";
import { lessonTopic, type LessonSummary, type ProblemSummary } from "@/content/schema";
import { nextStep } from "@/store/rules";
import { useHydrateProgress, useProgress } from "@/store/use-progress";
import { buttonClass } from "../button-class";
import { ArrowUpRight } from "../icons";

/**
 * The two hero buttons. A first-time visitor starts learning; a returning one is offered the next
 * lesson or the next unsolved problem. The server render is always the first-time version, so
 * the page does not flash between the two.
 */
export function HomeActions({
  lessons,
  taskCounts,
  problems,
}: {
  lessons: LessonSummary[];
  taskCounts: number[];
  problems: ProblemSummary[];
}) {
  const hydrated = useProgress((s) => s.hydrated);
  const state = useProgress((s) => s.state);
  useHydrateProgress();

  // Before progress loads (and on the server) everyone is a first-time visitor.
  const step = hydrated
    ? nextStep(
        lessons,
        taskCounts,
        problems.map((p) => p.slug),
        state,
      )
    : ({ kind: "start" } as const);
  let main = { href: "/learn", label: "Start learning" };
  if (step.kind === "lesson") {
    const lesson = lessons[step.index]!;
    main = { href: `/learn/${lesson.slug}`, label: `Continue: ${lessonTopic(lesson)}` };
  } else if (step.kind === "problem") {
    const problem = problems.find((p) => p.slug === step.slug)!;
    main = { href: `/problems/${problem.slug}`, label: `Continue: ${problem.title}` };
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-4">
      <Link href={main.href} className={buttonClass("solid")} data-testid="start">
        {main.label} <ArrowUpRight size={16} className="-ml-1" />
      </Link>
      <Link href="/problems" className={buttonClass("outline")} data-testid="jump-to-problems">
        Practise the problems
      </Link>
    </div>
  );
}
