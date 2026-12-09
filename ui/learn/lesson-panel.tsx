"use client";
import { useState } from "react";
import Link from "next/link";
import type { Lesson, LessonSummary, ProblemSummary } from "@/content/schema";
import type { CheckOutcome } from "@/engine/types";
import { Badge, ButtonLink, TabPanel, Tabs } from "../primitives";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight } from "../icons";

type Tab = "learn" | "try";

export interface TaskResult {
  task: number;
  out: CheckOutcome;
}

/** The left panel of a lesson: the teaching, then the tasks and where to practise next. */
export function LessonPanel({
  lesson,
  total,
  doneTasks,
  active,
  onPickTask,
  result,
  practice,
  nav,
}: {
  lesson: Lesson;
  total: number;
  doneTasks: number[];
  active: number;
  onPickTask: (i: number) => void;
  result: TaskResult | null;
  practice: ProblemSummary[];
  nav: { prev?: LessonSummary; next?: LessonSummary };
}) {
  const [tab, setTab] = useState<Tab>("learn");
  const [hintOpen, setHintOpen] = useState<number | null>(null);
  const finished = doneTasks.length >= lesson.tasks.length;
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="px-4 pt-4">
          <p className="text-ink-muted text-xs">
            Lesson {lesson.id} of {total}
          </p>
          <h1 className="mt-1 text-xl leading-tight font-medium sm:text-2xl">{lesson.title}</h1>
          <p className="text-ink-muted mt-1.5 text-sm">{lesson.summary}</p>
        </header>
        <Tabs
          idPrefix="lesson"
          label="Lesson"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "learn", label: "Learn" },
            {
              id: "try",
              label: "Try it",
              badge: (
                <span className="text-ink-muted text-[10px]">
                  {doneTasks.length}/{lesson.tasks.length}
                </span>
              ),
            },
          ]}
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <TabPanel
            idPrefix="lesson"
            id="learn"
            active={tab === "learn"}
            className="flex flex-col gap-5 outline-none"
          >
            {lesson.intro.map((s, i) => (
              <article key={s.title} className="flex flex-col gap-2" data-testid="lesson-section">
                <h2 className="text-sm font-medium">
                  <span className="text-ink-muted mr-1.5 font-mono text-xs">{i + 1}.</span>
                  {s.title}
                </h2>
                {s.body.split(/\n\s*\n/).map((para, j) => (
                  <p key={j} className="text-sm leading-relaxed">
                    {para.replace(/\n/g, " ")}
                  </p>
                ))}
                {s.example ? (
                  <pre className="sql border-border overflow-x-auto rounded-md border bg-[var(--editor-bg)] p-2.5 whitespace-pre-wrap">
                    {s.example}
                  </pre>
                ) : null}
              </article>
            ))}
            <p className="text-ink-muted text-xs">
              Change the query on the right and the canvas follows. When you are ready, open Try it.
            </p>
          </TabPanel>
          <TabPanel
            idPrefix="lesson"
            id="try"
            active={tab === "try"}
            className="flex flex-col gap-3 outline-none"
          >
            <p className="text-ink-muted text-xs">
              Write the query in the editor, then press Check. Pick any task, in any order.
            </p>
            <ol className="flex flex-col gap-2">
              {lesson.tasks.map((t, i) => {
                const done = doneTasks.includes(i);
                const isActive = active === i;
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => onPickTask(i)}
                      aria-current={isActive ? "true" : undefined}
                      data-testid="task"
                      className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left text-sm transition-colors ${isActive ? "border-card-edge-hover bg-surface-2" : "border-border hover:border-card-edge-hover"}`}
                    >
                      <span
                        className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] ${done ? "border-success text-success" : "border-border text-ink-muted"}`}
                        aria-label={done ? "Done" : "Not done yet"}
                      >
                        {done ? <Check size={11} /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block leading-relaxed">{t.prompt}</span>
                        {isActive && t.hint ? (
                          <span className="mt-2 block">
                            {hintOpen === i ? (
                              <span className="text-ink-muted block text-xs leading-relaxed">
                                Hint: {t.hint}
                              </span>
                            ) : (
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setHintOpen(i);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setHintOpen(i);
                                  }
                                }}
                                className="text-ink-muted hover:text-foreground text-xs underline underline-offset-4"
                              >
                                Show a hint
                              </span>
                            )}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {result && result.out.ok && result.out.verdict.pass ? (
              <p role="status" className="text-success text-sm" data-testid="task-pass">
                Task {result.task + 1} done.
              </p>
            ) : null}
            {finished ? (
              <section
                className="border-card-edge-hover mt-1 flex flex-col gap-3 rounded-xl border p-4"
                data-testid="lesson-done"
              >
                <p className="text-sm">
                  <span className="highlight">Lesson complete</span>
                </p>
                {practice.length ? (
                  <>
                    <p className="text-ink-muted text-xs">Now use it on a real problem:</p>
                    <ul className="flex flex-col gap-1.5">
                      {practice.map((p) => (
                        <li key={p.slug}>
                          <Link
                            href={`/problems/${p.slug}`}
                            className="hover:text-brand inline-flex items-center gap-1 text-sm underline underline-offset-4"
                          >
                            {p.title} <ArrowUpRight size={12} />
                          </Link>{" "}
                          <Badge tone="neutral">{p.difficulty}</Badge>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
                {nav.next ? (
                  <ButtonLink
                    href={`/learn/${nav.next.slug}`}
                    variant="soft"
                    size="sm"
                    className="self-start"
                    data-testid="next-lesson"
                  >
                    Next: {nav.next.title} <ArrowUpRight size={14} />
                  </ButtonLink>
                ) : (
                  <ButtonLink href="/problems" variant="soft" size="sm" className="self-start">
                    Go to the problems <ArrowUpRight size={14} />
                  </ButtonLink>
                )}
              </section>
            ) : null}
          </TabPanel>
        </div>
      </div>
      <nav
        aria-label="Lesson navigation"
        className="border-border flex items-center justify-between gap-2 border-t px-3 py-2 text-xs"
      >
        {nav.prev ? (
          <Link
            href={`/learn/${nav.prev.slug}`}
            className="text-ink-muted hover:text-foreground inline-flex min-w-0 items-center gap-1 transition-colors"
          >
            <ChevronLeft size={14} className="shrink-0" />
            <span className="sr-only">Previous lesson: </span>
            <span className="truncate">{nav.prev.title}</span>
          </Link>
        ) : (
          <Link href="/learn" className="text-ink-muted hover:text-foreground transition-colors">
            All lessons
          </Link>
        )}
        {nav.next ? (
          <Link
            href={`/learn/${nav.next.slug}`}
            className="text-ink-muted hover:text-foreground inline-flex min-w-0 items-center gap-1 text-right transition-colors"
          >
            <span className="sr-only">Next lesson: </span>
            <span className="truncate">{nav.next.title}</span>
            <ChevronRight size={14} className="shrink-0" />
          </Link>
        ) : null}
      </nav>
    </>
  );
}
