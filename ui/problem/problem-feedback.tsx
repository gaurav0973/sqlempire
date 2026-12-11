"use client";
import type { ProblemSummary } from "@/content/schema";
import { usePlay } from "@/store/use-play";
import { ButtonLink } from "../primitives";
import { ArrowUpRight } from "../icons";
import { VerdictPanel } from "../verdict-panel";

/** What a submission said: the solved banner with the link to the next problem, and the verdict. */
export function ProblemFeedback({ next, attempts }: { next?: ProblemSummary; attempts: number }) {
  const verdict = usePlay((s) => s.verdict);
  const solved = usePlay((s) => s.solved);
  if (!verdict) return null;
  return (
    <div className="flex flex-col gap-3" data-testid="feedback">
      {solved ? (
        <div
          role="status"
          className="border-card-edge-hover flex flex-wrap items-center gap-3 rounded-xl border p-4"
          data-testid="solved"
        >
          <p className="text-sm">
            <span className="highlight">{solved.first ? "Solved" : "Solved again"}</span>
          </p>
          {next ? (
            <ButtonLink
              href={`/problems/${next.slug}`}
              variant="soft"
              size="sm"
              className="ml-auto"
              data-testid="next-problem"
            >
              Next: {next.title} <ArrowUpRight size={14} />
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
      <VerdictPanel verdict={verdict} attempts={attempts} />
    </div>
  );
}
