"use client";
import { useEffect } from "react";
import Link from "next/link";
import { lessonTopic, type LessonSummary, type ProblemSummary } from "@/content/schema";
import { nextUnsolved } from "@/store/rules";
import { isLessonDone, useLearn, useLearnHydration } from "@/store/use-learn";
import { useProgress } from "@/store/use-progress";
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
  const hydrate = useProgress((s) => s.hydrate);
  const hydrated = useProgress((s) => s.hydrated);
  const state = useProgress((s) => s.state);
  const done = useLearn((s) => s.done);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  useLearnHydration();

  // Resume a lesson that is half done; otherwise the first one not finished.
  const unfinished = lessons.map((l, i) => !isLessonDone(done, l.slug, taskCounts[i]!));
  const inProgress = lessons.findIndex((l, i) => unfinished[i] && (done[l.slug]?.length ?? 0) > 0);
  const nextLessonIndex = inProgress >= 0 ? inProgress : unfinished.indexOf(true);
  const lessonsStarted = Object.keys(done).length > 0;
  const solved = hydrated ? problems.filter((p) => state.problems[p.slug]?.solved).length : 0;
  const nextProblem = problems.find(
    (p) =>
      p.slug ===
      nextUnsolved(
        problems.map((x) => x.slug),
        state,
      ),
  );

  let main = { href: "/learn", label: "Start learning" };
  if (lessonsStarted && nextLessonIndex >= 0)
    main = {
      href: `/learn/${lessons[nextLessonIndex]!.slug}`,
      label: `Continue: ${lessonTopic(lessons[nextLessonIndex]!)}`,
    };
  else if (solved > 0 && nextProblem && solved < problems.length)
    main = { href: `/problems/${nextProblem.slug}`, label: `Continue: ${nextProblem.title}` };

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
