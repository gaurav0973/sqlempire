import Link from "next/link";
import type { LessonSummary, ProblemSummary } from "@/content/schema";
import { Badge, ButtonLink } from "../primitives";
import { ArrowUpRight } from "../icons";

/** Shown once every task of a lesson is passed: problems to practise on, then the next step. */
export function LessonDone({
  practice,
  next,
}: {
  practice: ProblemSummary[];
  next?: LessonSummary;
}) {
  return (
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
      {next ? (
        <ButtonLink
          href={`/learn/${next.slug}`}
          variant="soft"
          size="sm"
          className="self-start"
          data-testid="next-lesson"
        >
          Next: {next.title} <ArrowUpRight size={14} />
        </ButtonLink>
      ) : (
        <ButtonLink href="/problems" variant="soft" size="sm" className="self-start">
          Go to the problems <ArrowUpRight size={14} />
        </ButtonLink>
      )}
    </section>
  );
}
