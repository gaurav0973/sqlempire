"use client";
import { useState } from "react";
import Link from "next/link";
import { lessonTopic, type LessonSummary, type ProblemSummary } from "@/content/schema";
import type { RecentSubmissionRow } from "@/lib/answer-check";
import { CodeBlock } from "../code-text";
import { Check } from "../icons";
import { useJson } from "../use-json";
import { VERDICTS, when } from "../submissions-list";

/** The learner's latest submissions across every problem and lesson, newest first, each one openable. */
export function RecentSubmissions({
  problems,
  lessons,
}: {
  problems: ProblemSummary[];
  lessons: LessonSummary[];
}) {
  const [open, setOpen] = useState<number | null>(null);
  const { data, error } = useJson<{ submissions: RecentSubmissionRow[] }>(
    "/api/submissions?recent=1&limit=30",
  );
  const rows = data?.submissions;

  if (error && !rows)
    return <p className="text-ink-muted text-sm">Could not load your submissions.</p>;
  if (!rows)
    return (
      <p className="text-ink-muted text-sm" role="status">
        Loading…
      </p>
    );
  if (!rows.length)
    return (
      <p className="text-ink-muted text-sm">
        No submissions yet. Every query you submit is kept here, with its verdict.
      </p>
    );

  const place = (r: RecentSubmissionRow) => {
    if (r.kind === "problem") {
      const p = problems.find((x) => x.slug === r.slug);
      return { title: p ? `${p.id}. ${p.title}` : r.slug, href: `/problems/${r.slug}` };
    }
    const l = lessons.find((x) => x.slug === r.slug);
    return {
      title: `${l ? lessonTopic(l) : r.slug}${r.task !== null ? `, task ${r.task + 1}` : ""}`,
      href: `/learn/${r.slug}`,
    };
  };

  return (
    <ol className="divide-border divide-y" data-testid="recent-submissions">
      {rows.map((r) => {
        const where = place(r);
        return (
          <li key={r.id} className="py-2.5 text-sm">
            <div className="flex items-center gap-3">
              <span className={r.pass ? "text-success" : "text-ink-muted"} aria-hidden="true">
                {r.pass ? <Check size={13} /> : "×"}
              </span>
              <Link
                href={where.href}
                className="hover:text-brand min-w-0 flex-1 truncate transition-colors"
              >
                {where.title}
              </Link>
              <span
                className={`hidden text-xs sm:inline ${r.pass ? "highlight" : "text-ink-muted"}`}
              >
                {VERDICTS[r.verdict] ?? r.verdict}
              </span>
              <span className="text-ink-muted w-28 shrink-0 text-right text-xs tabular-nums">
                {when(r.createdAt)}
              </span>
              <button
                type="button"
                onClick={() => setOpen(open === r.id ? null : r.id)}
                aria-expanded={open === r.id}
                className="text-ink-muted hover:text-foreground cursor-pointer text-xs underline underline-offset-4"
              >
                {open === r.id ? "Hide" : "Query"}
              </button>
            </div>
            {open === r.id ? (
              <div className="mt-2 pl-6">
                <CodeBlock code={r.query} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
