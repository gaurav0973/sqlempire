"use client";
import { usePlay } from "@/store/use-play";
import { ErrorCard } from "../error-card";
import { ResultTable } from "../result-table";
import { VerdictPanel } from "../verdict-panel";

/** The task that was last checked. Its verdict and any error are in the play store. */
export interface TaskResult {
  task: number;
}

/** Under a lesson's editor: any error, the verdict of the last task check, then the query result. */
export function LessonOutput({ result }: { result: TaskResult | null }) {
  const play = usePlay();
  return (
    <div className="min-h-[150px] flex-1 overflow-y-auto p-3 lg:min-h-0">
      {play.error ? (
        <div className="mb-3">
          <ErrorCard error={play.error} />
        </div>
      ) : null}
      {result && play.verdict ? (
        <div className="mb-3">
          <p className="text-ink-muted mb-1.5 text-xs">Task {result.task + 1}</p>
          <VerdictPanel verdict={play.verdict} attempts={0} />
        </div>
      ) : null}
      {play.final ? (
        <ResultTable
          columns={play.final.columns}
          rows={play.final.rows}
          truncated={play.final.truncated}
          caption="Query result"
          testId="results-table"
        />
      ) : (
        <p className="text-ink-muted text-sm">Your query&apos;s result shows up here.</p>
      )}
    </div>
  );
}
