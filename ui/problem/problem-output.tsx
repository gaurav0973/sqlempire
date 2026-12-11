"use client";
import type { PublicProblem } from "@/content/schema";
import { usePlay } from "@/store/use-play";
import { Sparkles } from "../icons";
import { ErrorCard } from "../error-card";
import { ResultTable } from "../result-table";

/**
 * Everything under a problem's editor: the "looks right" nudge, lint notes, and the result of the last
 * run. What a submission said (the verdict) is in the Feedback tab of the left panel.
 */
export function ProblemOutput({ problem }: { problem: PublicProblem }) {
  const play = usePlay();
  const mutation = problem.kind === "mutation";
  return (
    <>
      {play.looksRight && !play.verdict?.pass ? (
        <p
          role="status"
          className="border-success/30 text-success flex items-center gap-2 border-b px-3 py-2 text-sm"
          data-testid="looks-right"
        >
          <Sparkles size={15} /> This looks right. Submit it to mark the problem solved.
        </p>
      ) : null}
      {play.lint.length ? (
        <ul className="border-warning/30 text-warning border-b px-3 py-2 text-xs">
          {play.lint.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex min-h-[150px] flex-1 flex-col lg:min-h-0">
        <div className="border-border flex items-baseline gap-2 border-b px-3 py-2">
          <h2 className="text-sm font-medium">Result</h2>
          {play.final ? (
            <span className="text-ink-muted text-xs tabular-nums">
              {play.final.rows.length} {play.final.rows.length === 1 ? "row" : "rows"}
            </span>
          ) : null}
        </div>
        <div className="flex min-h-0 flex-1 flex-col p-3">
          {play.error ? (
            <div className="mb-3">
              <ErrorCard error={play.error} />
            </div>
          ) : null}
          {play.final ? (
            <ResultTable
              columns={play.final.columns}
              rows={play.final.rows}
              truncated={play.final.truncated}
              caption={mutation ? "Table after the DELETE" : "Query result"}
              fill
              testId="results-table"
            />
          ) : (
            <p className="text-ink-muted text-sm">
              {mutation
                ? "The table after your statement shows up here."
                : "Your query's result shows up here."}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
