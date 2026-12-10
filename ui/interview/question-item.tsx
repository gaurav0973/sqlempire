import Link from "next/link";
import type { ReactNode } from "react";
import type { InterviewKind, InterviewQuestion } from "@/content/schema";
import { CodeBlock, Prose } from "../code-text";
import { ChevronDown } from "../icons";

export const KIND_LABEL: Record<InterviewKind, string> = {
  concept: "Concept",
  query: "Query",
  trap: "Trap",
};

/** One question that opens to its short answer, an example if there is one, and a footer for a link. */
export function QuestionShell({
  id,
  label,
  question,
  answer,
  example,
  children,
}: {
  id: string;
  label?: string;
  question: string;
  answer: string;
  example?: string;
  children?: ReactNode;
}) {
  return (
    <details className="group" id={id}>
      <summary className="hover:bg-surface-2/60 flex cursor-pointer list-none items-start gap-3 px-5 py-4 transition-colors duration-200 [&::-webkit-details-marker]:hidden">
        {label ? (
          <span className="text-ink-muted mt-0.5 w-14 shrink-0 text-xs">{label}</span>
        ) : null}
        <span className="flex-1 text-sm font-medium sm:text-base">
          <Prose text={question} />
        </span>
        <ChevronDown
          size={16}
          className="text-ink-muted mt-1 shrink-0 transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <div
        className={`flex flex-col gap-3 px-5 pb-5 ${label ? "sm:pl-[calc(1.25rem+3.5rem+0.75rem)]" : ""}`}
      >
        <Prose text={answer} className="text-sm leading-relaxed text-gray-600 dark:text-gray-400" />
        {example ? <CodeBlock code={example} /> : null}
        {children}
      </div>
    </details>
  );
}

/** An interview question, with a link to the lesson that teaches it. */
export function QuestionItem({ q, lessonId }: { q: InterviewQuestion; lessonId: number }) {
  return (
    <QuestionShell
      id={`q-${q.id}`}
      label={KIND_LABEL[q.kind]}
      question={q.question}
      answer={q.answer}
      example={q.example}
    >
      <Link
        href={`/learn/${q.lesson}`}
        className="hover:text-brand text-ink-muted w-fit text-xs transition-colors duration-200"
      >
        {q.kind === "concept" ? "Read" : "Practise in"} lesson {lessonId}
      </Link>
    </QuestionShell>
  );
}
