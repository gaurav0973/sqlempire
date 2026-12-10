"use client";
import Link from "next/link";
import type { LessonSummary } from "@/content/schema";
import { isLessonDone } from "@/store/rules";
import { useHydrateProgress, useProgress } from "@/store/use-progress";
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
  const done = useProgress((s) => s.state.lessons);
  useHydrateProgress();
  const finished = lessons.map((l, i) => isLessonDone(done, l.slug, taskCounts[i]!));
  const doneCount = finished.filter(Boolean).length;
  const stages = groupByStage(lessons);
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
      <div className="mt-8 space-y-8">
        {stages.map((stage) => (
          <section key={stage.name} aria-labelledby={`stage-${stage.name}`}>
            <h2
              id={`stage-${stage.name}`}
              className="font-montserrat mb-3 text-base font-semibold sm:text-lg"
            >
              {stage.name}
            </h2>
            <ol className="card-chai divide-border divide-y overflow-hidden">
              {stage.lessons.map((l) => (
                <LessonRow key={l.slug} lesson={l} done={finished[l.id - 1]!} />
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Neighbouring lessons that share a stage, in order. */
function groupByStage(lessons: LessonSummary[]) {
  const stages: { name: string; lessons: LessonSummary[] }[] = [];
  for (const l of lessons) {
    const last = stages[stages.length - 1];
    if (last && last.name === l.stage) last.lessons.push(l);
    else stages.push({ name: l.stage, lessons: [l] });
  }
  return stages;
}

function LessonRow({ lesson: l, done }: { lesson: LessonSummary; done: boolean }) {
  return (
    <li>
      <Link
        href={`/learn/${l.slug}`}
        className="group hover:bg-surface-2/60 flex items-center gap-3 px-4 py-3.5 transition-colors duration-200 sm:gap-4 sm:px-5"
      >
        <span
          className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-xs ${done ? "border-success text-success" : "border-border text-ink-muted"}`}
          aria-label={done ? "Complete" : `Lesson ${l.id}`}
        >
          {done ? <Check size={12} /> : l.id}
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
  );
}
