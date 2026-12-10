"use client";
import type { Problem, ProblemSummary } from "@/content/schema";
import { usePlay } from "@/store/use-play";
import { ButtonLink, TabPanel, Tabs } from "../primitives";
import { ArrowUpRight, Sparkles } from "../icons";
import { ErrorCard } from "../error-card";
import { ResultTable } from "../result-table";
import { VerdictPanel } from "../verdict-panel";

/**
 * Everything under a problem's editor toolbar: the "looks right" nudge, lint notes, and the Result and
 * Feedback tabs (with the solved banner and the link to the next problem).
 */
export function ProblemOutput({
  problem,
  next,
  attempts,
}: {
  problem: Problem;
  next?: ProblemSummary;
  attempts: number;
}) {
  const play = usePlay();
  const tab = play.tab;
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
        <div className="border-border border-b px-2">
          <Tabs
            idPrefix="out"
            label="Output"
            value={tab}
            onChange={play.setTab}
            tabs={[
              {
                id: "results",
                label: "Result",
                badge: play.final ? (
                  <span className="text-ink-muted text-[10px]">{play.final.rows.length}</span>
                ) : undefined,
              },
              { id: "feedback", label: "Feedback" },
            ]}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {play.error ? (
            <div className="mb-3">
              <ErrorCard error={play.error} />
            </div>
          ) : null}
          <TabPanel idPrefix="out" id="results" active={tab === "results"} className="outline-none">
            {play.final ? (
              <ResultTable
                columns={play.final.columns}
                rows={play.final.rows}
                truncated={play.final.truncated}
                caption={mutation ? "Table after the DELETE" : "Query result"}
                testId="results-table"
              />
            ) : (
              <p className="text-ink-muted text-sm">
                {mutation
                  ? "The table after your statement shows up here."
                  : "Your query's result shows up here."}
              </p>
            )}
          </TabPanel>
          <TabPanel
            idPrefix="out"
            id="feedback"
            active={tab === "feedback"}
            className="flex flex-col gap-3 outline-none"
          >
            {play.solved ? (
              <div
                role="status"
                className="border-card-edge-hover flex flex-wrap items-center gap-3 rounded-xl border p-4"
                data-testid="solved"
              >
                <p className="text-sm">
                  <span className="highlight">{play.solved.first ? "Solved" : "Solved again"}</span>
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
            {play.verdict ? (
              <VerdictPanel verdict={play.verdict} attempts={attempts} />
            ) : (
              <p className="text-ink-muted text-sm">
                Press Submit when you think your query solves the problem. If it doesn&apos;t,
                you&apos;ll see exactly which rows or columns differ.
              </p>
            )}
          </TabPanel>
        </div>
      </div>
    </>
  );
}
