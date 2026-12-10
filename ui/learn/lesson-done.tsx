import Link from "next/link";
import type { LessonSummary, ProblemSummary } from "@/content/schema";
import { Badge, ButtonLink } from "../primitives";
import { ArrowUpRight } from "../icons";

/**
 * The end of a lesson: problems to practise on, then the next step. It closes the Learn tab for
 * everyone, and replaces the heading with "Lesson complete" once every task is passed. The last
 * lesson has no next one, so it points to the Interview and Theory pages.
 */
export function LessonDone({
  practice,
  next,
  complete,
}: {
  practice: ProblemSummary[];
  next?: LessonSummary;
  complete: boolean;
}) {
  return (
    <section
      className="border-card-edge-hover mt-1 flex flex-col gap-3 rounded-xl border p-4"
      data-testid={complete ? "lesson-done" : "lesson-next"}
    >
      <p className="text-sm">
        {complete ? <span className="highlight">Lesson complete</span> : "Where next"}
      </p>
      {practice.length ? (
        <>
          <p className="text-ink-muted text-xs">Use it on a real problem:</p>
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
        <>
          <p className="text-ink-muted text-xs">
            That was the last lesson. Rehearse the questions interviewers ask, or read the theory
            behind them.
          </p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/interview" variant="soft" size="sm">
              Interview questions <ArrowUpRight size={14} />
            </ButtonLink>
            <ButtonLink href="/theory" variant="outline" size="sm">
              Theory questions <ArrowUpRight size={14} />
            </ButtonLink>
          </div>
        </>
      )}
    </section>
  );
}
