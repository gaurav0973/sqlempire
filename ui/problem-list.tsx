"use client";
import Link from "next/link";
import { lessonTopic, SECTIONS, type LessonSummary, type ProblemSummary } from "@/content/schema";
import { useProgress } from "@/store/use-progress";
import { nextUnsolved } from "@/store/rules";
import { Level } from "./chai/ui/level";
import { Progress } from "./chai/ui/progress";
import { ButtonLink } from "./primitives";
import { ClosingCard, PageExplainer } from "./cross-links";
import { Check } from "./icons";

const levelName = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

/** All 50 problems, by section, with what the learner has solved so far. */
export function ProblemList({
  problems,
  lessons,
}: {
  problems: ProblemSummary[];
  lessons: LessonSummary[];
}) {
  const hydrated = useProgress((s) => s.hydrated);
  const state = useProgress((s) => s.state);
  const solved = (slug: string) => hydrated && !!state.problems[slug]?.solved;
  const total = problems.filter((p) => solved(p.slug)).length;
  const next = nextUnsolved(
    problems.map((p) => p.slug),
    state,
  );
  const nextProblem = problems.find((p) => p.slug === next) ?? problems[0]!;

  return (
    <div className="mx-auto w-full max-w-6xl p-6 sm:p-12">
      <div className="space-y-3">
        <h1 className="text-2xl font-medium sm:text-center sm:text-3xl">The 50 problems</h1>
        <p className="mx-auto max-w-3xl text-base text-neutral-700 sm:text-center sm:text-lg dark:text-neutral-400">
          The LeetCode Top SQL 50, in study-plan order. Every one opens with its tables loaded and{" "}
          <span className="highlight">a visualizer ready to run</span>.
        </p>
        <PageExplainer page="practice" />
      </div>

      <div className="card-chai mt-8 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="text-ink-muted text-sm" aria-live="polite">
            <span className="font-montserrat text-foreground text-2xl font-medium tabular-nums">
              {total}
            </span>{" "}
            of {problems.length} solved
          </p>
          <Progress
            value={total}
            max={problems.length}
            className="mt-2"
            aria-label="Problems solved"
          />
        </div>
        <ButtonLink href={`/problems/${nextProblem.slug}`} variant="solid" data-testid="continue">
          {total === 0
            ? "Start with problem 1"
            : total === problems.length
              ? "Review the last problem"
              : `Continue: ${nextProblem.title}`}
        </ButtonLink>
      </div>

      {SECTIONS.map((section) => {
        const list = problems.filter((p) => p.section === section.id);
        const done = list.filter((p) => solved(p.slug)).length;
        return (
          <section key={section.id} aria-labelledby={`sec-${section.id}`} className="mt-12">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`sec-${section.id}`} className="text-2xl font-medium sm:text-[30px]">
                {section.name}
              </h2>
              <p className="text-ink-muted text-sm tabular-nums">
                {done} / {list.length}
              </p>
            </div>
            <p className="text-gray-600 sm:text-lg dark:text-gray-300">{section.topics}</p>
            <p className="text-ink-muted mt-1 text-xs">
              Learn this first:{" "}
              {section.learnFirst.map((slug, i) => {
                const lesson = lessons.find((l) => l.slug === slug)!;
                return (
                  <span key={slug}>
                    {i > 0 ? ", " : null}
                    <Link
                      href={`/learn/${slug}`}
                      className="hover:text-brand text-foreground underline underline-offset-4 transition-colors"
                    >
                      {lessonTopic(lesson)}
                    </Link>
                  </span>
                );
              })}
            </p>
            <ol className="card-chai divide-border mt-4 divide-y overflow-hidden">
              {list.map((p) => {
                const isSolved = solved(p.slug);
                return (
                  <li key={p.slug}>
                    <Link
                      href={`/problems/${p.slug}`}
                      className="group hover:bg-surface-2/60 flex items-center gap-3 px-4 py-3 transition-colors duration-200 sm:gap-4 sm:px-5"
                      data-testid={`problem-${p.id}`}
                    >
                      <span className="text-ink-muted w-6 shrink-0 text-right text-sm tabular-nums">
                        {p.id}
                      </span>
                      <span
                        className="flex size-4 shrink-0 items-center justify-center"
                        aria-hidden="true"
                      >
                        {isSolved ? (
                          <Check size={16} className="text-success" />
                        ) : (
                          <span className="bg-border size-1.5 rounded-full" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-montserrat group-hover:text-brand block truncate text-[15px] font-medium">
                          {p.title}
                        </span>
                        <span className="text-ink-muted block truncate text-xs">
                          {p.concepts.slice(0, 4).join(", ")}
                        </span>
                      </span>
                      {isSolved ? <span className="sr-only">Solved.</span> : null}
                      <span className="text-ink-muted hidden text-xs tabular-nums sm:inline">
                        LC {p.leetcodeId}
                      </span>
                      <Level level={levelName[p.difficulty]} className="w-16 justify-end" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      <ClosingCard page="practice" />

      <p className="text-ink-muted mt-8 text-center text-xs">
        Problem selection follows LeetCode&apos;s Top SQL 50 study plan. Statements and data are
        written for this site. Not affiliated with LeetCode.
      </p>
    </div>
  );
}
