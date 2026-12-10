import Link from "next/link";
import type { InterviewKind, InterviewQuestion } from "@/content/schema";
import { CodeBlock, Prose } from "../code-text";
import { ChevronDown } from "../icons";

export const KIND_LABEL: Record<InterviewKind, string> = {
  concept: "Concept",
  query: "Query",
  trap: "Trap",
};

/** One question that opens to its short answer, an example query if there is one, and the lesson. */
export function QuestionItem({ q, lessonId }: { q: InterviewQuestion; lessonId: number }) {
  return (
    <details className="group" id={`q-${q.id}`}>
      <summary className="hover:bg-surface-2/60 flex cursor-pointer list-none items-start gap-3 px-5 py-4 transition-colors duration-200 [&::-webkit-details-marker]:hidden">
        <span className="text-ink-muted mt-0.5 w-14 shrink-0 text-xs">{KIND_LABEL[q.kind]}</span>
        <span className="flex-1 text-sm font-medium sm:text-base">
          <Prose text={q.question} />
        </span>
        <ChevronDown
          size={16}
          className="text-ink-muted mt-1 shrink-0 transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <div className="flex flex-col gap-3 px-5 pb-5 sm:pl-[calc(1.25rem+3.5rem+0.75rem)]">
        <Prose
          text={q.answer}
          className="text-sm leading-relaxed text-gray-600 dark:text-gray-400"
        />
        {q.example ? <CodeBlock code={q.example} /> : null}
        <Link
          href={`/learn/${q.lesson}`}
          className="hover:text-brand text-ink-muted w-fit text-xs transition-colors duration-200"
        >
          {q.kind === "concept" ? "Read" : "Practise in"} lesson {lessonId}
        </Link>
      </div>
    </details>
  );
}
