"use client";
import { useState } from "react";
import type { InterviewKind, InterviewQuestion, LessonSummary } from "@/content/schema";
import { Button } from "../primitives";
import { ClosingCard, PageExplainer } from "../cross-links";
import { KIND_LABEL, QuestionItem } from "./question-item";

type Filter = InterviewKind | "all";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "concept", label: "Concepts" },
  { id: "query", label: "Queries" },
  { id: "trap", label: "Traps" },
];

/** Every interview question, grouped by the lesson that teaches its topic, with a filter by kind. */
export function InterviewList({
  lessons,
  questions,
}: {
  lessons: LessonSummary[];
  questions: InterviewQuestion[];
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = questions.filter((q) => filter === "all" || q.kind === filter);
  return (
    <div className="mx-auto w-full max-w-4xl p-6 sm:p-12">
      <div className="space-y-3">
        <h1 className="text-2xl font-medium sm:text-center sm:text-3xl">Interview questions</h1>
        <p className="mx-auto max-w-3xl text-base text-neutral-700 sm:text-center sm:text-lg dark:text-neutral-400">
          What interviewers ask about each topic, with the short answer.{" "}
          <span className="highlight">Practise any of them in its lesson</span>, on the canvas.
        </p>
        <PageExplainer page="interview" />
      </div>
      <div
        role="group"
        aria-label="Show"
        className="mt-8 flex flex-wrap items-center gap-2 sm:justify-center"
      >
        {FILTERS.map((f) => (
          <Button
            key={f.id}
            size="sm"
            variant={filter === f.id ? "soft" : "outline"}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </Button>
        ))}
        <span className="text-ink-muted ml-1 text-xs" aria-live="polite">
          {shown.length} {shown.length === 1 ? "question" : "questions"}
        </span>
      </div>
      <div className="mt-8 space-y-8">
        {lessons.map((l) => {
          const list = shown.filter((q) => q.lesson === l.slug);
          if (list.length === 0) return null;
          return (
            <section key={l.slug} id={l.slug} aria-labelledby={`topic-${l.slug}`}>
              <h2
                id={`topic-${l.slug}`}
                className="font-montserrat mb-3 text-base font-semibold sm:text-lg"
              >
                {l.title}
              </h2>
              <div className="card-chai divide-border divide-y overflow-hidden">
                {list.map((q) => (
                  <QuestionItem key={q.id} q={q} lessonId={l.id} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <ClosingCard page="interview" />
      <p className="text-ink-muted mt-8 text-center text-xs">
        {KIND_LABEL.concept}: explain it. {KIND_LABEL.query}: write it. {KIND_LABEL.trap}: spot the
        bug.
      </p>
    </div>
  );
}
