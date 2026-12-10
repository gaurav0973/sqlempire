"use client";
import { useCallback, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Concept, Problem, ProblemSummary } from "@/content/schema";
import { getEngine } from "@/engine/client";
import { usePlay } from "@/store/use-play";
import { useProgress } from "@/store/use-progress";
import type { Stage } from "@/visualizer/types";
import { useReducedMotionPref } from "../use-reduced-motion";
import { Button, ButtonLink, Kbd, TabPanel, Tabs } from "../primitives";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Play,
  Restart,
  Sparkles,
} from "../icons";
import { ErrorCard } from "../error-card";
import { ResultTable } from "../result-table";
import { VerdictPanel } from "../verdict-panel";
import { ProblemPanel } from "./problem-panel";

const SqlEditor = dynamic(() => import("../sql-editor").then((m) => m.SqlEditor), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-full animate-pulse" aria-label="Loading editor" />,
});
const Player = dynamic(() => import("@/visualizer/components/player").then((m) => m.Player), {
  ssr: false,
  loading: () => (
    <div className="bg-surface-2 h-48 animate-pulse rounded-lg" aria-label="Loading visualizer" />
  ),
});

export interface ProblemNav {
  prev?: ProblemSummary;
  next?: ProblemSummary;
}

export function ProblemWorkspace({
  problem,
  concepts,
  nav,
}: {
  problem: Problem;
  concepts: Concept[];
  nav: ProblemNav;
}) {
  const hydrated = useProgress((s) => s.hydrated);
  const progress = useProgress((s) => s.state.problems[problem.slug]);
  const speed = useProgress((s) => s.state.settings.speed);
  const setSettings = useProgress((s) => s.setSettings);
  const revealHint = useProgress((s) => s.revealHint);
  const degraded = useProgress((s) => s.degradedReason);
  const reduced = useReducedMotionPref();

  const play = usePlay();
  const ready = hydrated && play.slug === problem.slug;

  // Start the session once progress is loaded (to restore the last query). A fresh problem runs its
  // starter query straight away, so the visualizer opens on the input table instead of an empty box.
  useEffect(() => {
    if (!hydrated) return;
    const saved = useProgress.getState().problem(problem.slug)?.lastQuery;
    usePlay.getState().init(problem, saved ?? problem.starterQuery);
    if (!saved && problem.kind === "query") void usePlay.getState().run(problem);
    else {
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number })
        .requestIdleCallback;
      if (idle) idle(() => void getEngine().warmUp());
      else setTimeout(() => void getEngine().warmUp(), 300);
    }
  }, [hydrated, problem]);

  const schema = useMemo(
    () => Object.fromEntries(problem.tables.map((t) => [t.name, t.columns.map((c) => c.name)])),
    [problem.tables],
  );
  const run = useCallback(() => void usePlay.getState().run(problem), [problem]);
  const submit = useCallback(() => void usePlay.getState().submit(problem), [problem]);
  const onStageChange = useCallback(
    (s: Stage | null) => usePlay.getState().setHighlight(s?.range ?? null),
    [],
  );
  const hintsRevealed = progress?.hintsUsed ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-3 px-3 pt-1 pb-3 sm:px-5 lg:h-[calc(100dvh-4.5rem)] lg:min-h-[640px] lg:flex-none">
      {degraded ? (
        <p
          role="status"
          className="border-warning/40 text-warning rounded-lg border px-3 py-2 text-sm"
        >
          {degraded}
        </p>
      ) : null}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        {/* Left: the problem, then the editor. */}
        <div className="flex min-h-0 flex-col gap-3">
          <aside
            className="card flex max-h-[70vh] min-h-0 flex-col overflow-hidden lg:max-h-none lg:flex-[1.15]"
            aria-label="Problem"
          >
            <ProblemPanel
              problem={problem}
              concepts={concepts}
              solved={!!progress?.solved}
              hintsRevealed={hintsRevealed}
              onRevealHint={() => revealHint(problem.slug, hintsRevealed + 1)}
            />
            <nav
              aria-label="Problem navigation"
              className="border-border flex items-center justify-between gap-2 border-t px-3 py-2 text-xs"
            >
              {nav.prev ? (
                <Link
                  href={`/problems/${nav.prev.slug}`}
                  className="text-ink-muted hover:text-foreground inline-flex min-w-0 items-center gap-1 transition-colors"
                >
                  <ChevronLeft size={14} className="shrink-0" />{" "}
                  <span className="sr-only">Previous problem: </span>
                  <span className="truncate">{nav.prev.title}</span>
                </Link>
              ) : (
                <span />
              )}
              {nav.next ? (
                <Link
                  href={`/problems/${nav.next.slug}`}
                  className="text-ink-muted hover:text-foreground inline-flex min-w-0 items-center gap-1 text-right transition-colors"
                >
                  <span className="sr-only">Next problem: </span>
                  <span className="truncate">{nav.next.title}</span>{" "}
                  <ChevronRight size={14} className="shrink-0" />
                </Link>
              ) : null}
            </nav>
          </aside>

          <section
            className="card flex min-h-[260px] flex-col overflow-hidden lg:min-h-[240px] lg:flex-1"
            aria-label="Query editor"
          >
            <div className="border-border flex items-center gap-2 border-b px-3 py-1.5">
              <h2 className="text-sm font-medium">
                {problem.kind === "mutation" ? "Your statement" : "Your query"}
              </h2>
              <button
                type="button"
                onClick={() => play.setSql(problem.starterQuery)}
                className="text-ink-muted hover:bg-surface-2 hover:text-foreground ml-auto inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 text-xs transition-colors"
                title="Reset to the starter query"
              >
                <Restart size={13} /> Reset
              </button>
            </div>
            <div className="min-h-[140px] flex-1 lg:min-h-0">
              {ready ? (
                <SqlEditor
                  value={play.sql}
                  onChange={play.setSql}
                  onRun={run}
                  onCheck={submit}
                  schema={schema}
                  highlight={play.highlight}
                  label={`SQL editor for ${problem.title}`}
                />
              ) : (
                <div className="bg-surface-2 h-full animate-pulse" />
              )}
            </div>
            <div className="border-border flex flex-wrap items-center gap-2 border-t px-3 py-2.5">
              <Button
                variant="solid"
                onClick={run}
                disabled={!ready || !!play.busy}
                data-testid="run"
                aria-keyshortcuts="Control+Enter Meta+Enter"
              >
                <Play size={13} /> {play.busy === "run" ? "Running" : "Run and visualize"}
              </Button>
              <Button
                variant="outline"
                onClick={submit}
                disabled={!ready || !!play.busy}
                data-testid="submit"
                aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
              >
                <Check size={14} /> {play.busy === "check" ? "Checking" : "Submit"}
              </Button>
              <span className="text-ink-muted ml-auto hidden text-[11px] xl:inline">
                <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> run, add <Kbd>Shift</Kbd> to submit
              </span>
            </div>
            {play.looksRight && !play.verdict?.pass ? (
              <p
                role="status"
                className="border-success/30 text-success flex items-center gap-2 border-t px-3 py-2 text-sm"
                data-testid="looks-right"
              >
                <Sparkles size={15} /> This looks right. Submit it to mark the problem solved.
              </p>
            ) : null}
            {play.lint.length ? (
              <ul className="border-warning/30 text-warning border-t px-3 py-2 text-xs">
                {play.lint.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            ) : null}
          </section>
        </div>

        {/* Right: the visualizer, the main stage. */}
        <section className="card flex min-h-[420px] flex-col overflow-hidden" aria-label="Output">
          <div className="border-border flex items-center gap-2 border-b px-2">
            <Tabs
              idPrefix="out"
              label="Output"
              value={play.tab}
              onChange={play.setTab}
              tabs={[
                {
                  id: "visualize",
                  label: (
                    <>
                      <Eye size={14} /> Step by step
                    </>
                  ),
                },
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
            {play.ms !== null ? (
              <span className="text-ink-muted ml-auto pr-2 text-[11px] tabular-nums">
                {play.ms} ms
              </span>
            ) : null}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4" aria-busy={!!play.busy}>
            {play.error ? (
              <div className="mb-3">
                <ErrorCard error={play.error} />
              </div>
            ) : null}
            <TabPanel
              idPrefix="out"
              id="visualize"
              active={play.tab === "visualize"}
              className="h-full outline-none"
            >
              {play.viz?.supported ? (
                <Player
                  key={play.runId}
                  stages={play.viz.stages}
                  speed={speed}
                  onSpeedChange={(s) => setSettings({ speed: s })}
                  reducedMotion={reduced}
                  onStageChange={onStageChange}
                />
              ) : play.viz && play.final ? (
                <div className="flex flex-col gap-3">
                  <p
                    className="border-info/40 rounded-lg border px-3 py-2 text-sm"
                    data-testid="viz-unsupported"
                  >
                    {play.viz.reason}
                  </p>
                  <ResultTable
                    columns={play.final.columns}
                    rows={play.final.rows}
                    truncated={play.final.truncated}
                    caption="Query result"
                  />
                </div>
              ) : !play.error ? (
                <EmptyOutput busy={!!play.busy} />
              ) : null}
            </TabPanel>
            <TabPanel
              idPrefix="out"
              id="results"
              active={play.tab === "results"}
              className="outline-none"
            >
              {play.final ? (
                <ResultTable
                  columns={play.final.columns}
                  rows={play.final.rows}
                  truncated={play.final.truncated}
                  caption="Query result"
                  testId="results-table"
                />
              ) : !play.error ? (
                <EmptyOutput busy={!!play.busy} />
              ) : null}
            </TabPanel>
            <TabPanel
              idPrefix="out"
              id="feedback"
              active={play.tab === "feedback"}
              className="flex flex-col gap-3 outline-none"
            >
              {play.solved ? (
                <div
                  role="status"
                  className="border-card-edge-hover flex flex-wrap items-center gap-3 rounded-xl border p-4"
                  data-testid="solved"
                >
                  <p className="text-sm">
                    <span className="highlight">
                      {play.solved.first ? "Solved" : "Solved again"}
                    </span>
                    <span className="text-ink-muted"> · {problem.title}</span>
                  </p>
                  {nav.next ? (
                    <ButtonLink
                      href={`/problems/${nav.next.slug}`}
                      variant="soft"
                      size="sm"
                      className="ml-auto"
                      data-testid="next-problem"
                    >
                      Next: {nav.next.title} <ArrowUpRight size={14} />
                    </ButtonLink>
                  ) : (
                    <ButtonLink href="/problems" variant="soft" size="sm" className="ml-auto">
                      All problems <ArrowUpRight size={14} />
                    </ButtonLink>
                  )}
                </div>
              ) : null}
              {play.verdict ? (
                <VerdictPanel verdict={play.verdict} attempts={progress?.attempts ?? 0} />
              ) : !play.error ? (
                <p className="text-ink-muted text-sm">
                  Press Submit when you think your query solves the problem. If it doesn&apos;t,
                  you&apos;ll see exactly which rows or columns differ.
                </p>
              ) : null}
            </TabPanel>
          </div>
        </section>
      </div>
    </div>
  );
}

function EmptyOutput({ busy }: { busy: boolean }) {
  return (
    <div className="text-ink-muted flex h-full min-h-[240px] flex-col items-center justify-center gap-2 text-center text-sm">
      <Eye size={28} className="text-line-strong" />
      {busy ? (
        <p>Starting the SQL engine</p>
      ) : (
        <p>
          Press <strong className="text-foreground font-medium">Run and visualize</strong> to watch
          your query move through each step.
        </p>
      )}
    </div>
  );
}
