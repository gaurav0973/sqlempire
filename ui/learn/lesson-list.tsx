"use client";
import { useEffect } from "react";
import Link from "next/link";
import type { LessonSummary } from "@/content/schema";
import { useLearn, isLessonDone } from "@/store/use-learn";
import { ButtonLink } from "../primitives";
import { ArrowUpRight, Check } from "../icons";

/** The Learn track: lessons in order, with a tick on the ones whose tasks are all passed. */
export function LessonList({
  lessons,
  taskCounts,
}: {
  lessons: LessonSummary[];
  taskCounts: number[];
}) {
  const done = useLearn((s) => s.done);
  useEffect(() => {
    void useLearn.persist.rehydrate();
  }, []);
  const finished = lessons.map((l, i) => isLessonDone(done, l.slug, taskCounts[i]!));
  const doneCount = finished.filter(Boolean).length;
  const next = lessons[finished.findIndex((f) => !f)] ?? lessons[0]!;
  return (
    <div className="mx-auto w-full max-w-6xl p-6 sm:p-12">
      <div className="space-y-3">
        <h1 className="text-2xl font-medium sm:text-center sm:text-3xl">Learn SQL</h1>
        <p className="mx-auto max-w-3xl text-base text-neutral-700 sm:text-center sm:text-lg dark:text-neutral-400">
          Short lessons that build one idea at a time, each on a tiny database with{" "}
          <span className="highlight">the canvas running your query</span>. Take them in order, then
          practise on real problems.
        </p>
      </div>
      <div className="card-chai mt-8 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <p className="text-ink-muted flex-1 text-sm" aria-live="polite">
          <span className="font-montserrat text-foreground text-2xl font-medium tabular-nums">
            {doneCount}
          </span>{" "}
          of {lessons.length} lessons complete
        </p>
        <ButtonLink href={`/learn/${next.slug}`} variant="solid" data-testid="continue-learning">
          {doneCount === 0 ? "Start with lesson 1" : `Continue: ${next.title}`}
        </ButtonLink>
      </div>
      <ol className="card-chai divide-border mt-8 divide-y overflow-hidden">
        {lessons.map((l, i) => (
          <li key={l.slug}>
            <Link
              href={`/learn/${l.slug}`}
              className="group hover:bg-surface-2/60 flex items-center gap-3 px-4 py-3.5 transition-colors duration-200 sm:gap-4 sm:px-5"
            >
              <span
                className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-xs ${finished[i] ? "border-success text-success" : "border-border text-ink-muted"}`}
                aria-label={finished[i] ? "Complete" : `Lesson ${l.id}`}
              >
                {finished[i] ? <Check size={12} /> : l.id}
              </span>
              <span className="min-w-0 flex-1">
                <span className="group-hover:text-brand block text-sm font-medium transition-colors">
                  {l.title}
                </span>
                <span className="text-ink-muted block text-xs">{l.summary}</span>
              </span>
              <ArrowUpRight size={14} className="text-ink-muted shrink-0" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
