"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Problem } from "@/content/schema";
import { usePlay } from "@/store/use-play";
import { useLayout } from "@/store/use-layout";
import { useProgress } from "@/store/use-progress";
import { buildFlow, flowKey, type Flow, type FlowInputTable } from "@/visualizer/flow";
import type { Range } from "@/visualizer/types";
import { useReducedMotionPref } from "../use-reduced-motion";
import { Button, ButtonLink, Kbd, TabPanel, Tabs } from "../primitives";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Play, Restart, Sparkles } from "../icons";
import { ErrorCard } from "../error-card";
import { ResultTable } from "../result-table";
import { VerdictPanel } from "../verdict-panel";
import { ProblemPanel } from "../problem/problem-panel";
import type { ProblemNav } from "../problem/problem-workspace";
import { FlowCanvas, type FlowCanvasHandle } from "./flow-canvas";
import { PanelLayout } from "./panel-layout";

const SqlEditor = dynamic(() => import("../sql-editor").then((m) => m.SqlEditor), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-full animate-pulse" aria-label="Loading editor" />,
});

/** How long the editor must be still before the canvas follows what was typed. */
const PREVIEW_DELAY_MS = 350;

export function FlowWorkspace({ problem, nav }: { problem: Problem; nav: ProblemNav }) {
  const hydrated = useProgress((s) => s.hydrated);
  const progress = useProgress((s) => s.state.problems[problem.slug]);
  const revealHint = useProgress((s) => s.revealHint);
  const degraded = useProgress((s) => s.degradedReason);
  const reduced = useReducedMotionPref();
  const play = usePlay();
  const ready = hydrated && play.slug === problem.slug;
  const canvas = useRef<FlowCanvasHandle>(null);

  useEffect(() => {
    if (!hydrated) return;
    const saved = useProgress.getState().problem(problem.slug)?.lastQuery;
    usePlay.getState().init(problem, saved ?? problem.starterQuery);
    void usePlay.getState().preview();
  }, [hydrated, problem]);

  // Live: redraw shortly after typing stops. Half-typed SQL just keeps the last good picture.
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => void usePlay.getState().preview(), PREVIEW_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [play.sql, ready]);

  // Alt+1 / 2 / 3 jump between the problem, the canvas and the editor, so the whole page works
  // without a mouse. A folded panel is opened first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const id = ({ "1": "problem", "2": "canvas", "3": "editor" } as const)[
        e.key as "1" | "2" | "3"
      ];
      if (!id) return;
      e.preventDefault();
      const layout = useLayout.getState();
      if (id !== "canvas" && layout.collapsed[id]) layout.toggle(id);
      requestAnimationFrame(() => {
        const panel = document.querySelector<HTMLElement>(`[data-panel="${id}"]`);
        const target =
          id === "canvas"
            ? panel?.querySelector<HTMLElement>('[data-testid="flow-canvas"]')
            : id === "editor"
              ? panel?.querySelector<HTMLElement>(".cm-content")
              : panel?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
        target?.focus();
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const inputs = useMemo<FlowInputTable[]>(
    () =>
      problem.tables.map((t) => ({
        name: t.name,
        columns: t.columns.map((c) => c.name),
        rows: t.rows,
      })),
    [problem.tables],
  );
  const built = useMemo(
    () => (play.viz?.supported ? buildFlow(play.viz.stages, inputs) : null),
    [play.viz, inputs],
  );
  // Keep drawing the last good flow while the SQL is half-typed or unsupported.
  const [kept, setKept] = useState<Flow | null>(null);
  const builtKey = built ? flowKey(built) : null;
  const keptSame = !!built && !!kept && flowKey(kept) === builtKey;
  if (built && !keptSame) setKept(built);
  const bare = useMemo(() => buildFlow([], inputs), [inputs]);
  // The same picture keeps the same object, so a repeat preview does not restart the animation.
  const flow = built ? (keptSame ? kept : built) : (kept ?? bare);

  // When typing produces a new picture, replay it with the camera following, so the change is
  // watched left to right rather than appearing all at once.
  const firstFlow = useRef(true);
  useEffect(() => {
    if (firstFlow.current) {
      firstFlow.current = false;
      return;
    }
    canvas.current?.replay();
  }, [flow]);

  const schema = useMemo(
    () => Object.fromEntries(problem.tables.map((t) => [t.name, t.columns.map((c) => c.name)])),
    [problem.tables],
  );
  const run = useCallback(() => {
    canvas.current?.replay();
    void usePlay.getState().run(problem);
  }, [problem]);
  const submit = useCallback(() => void usePlay.getState().submit(problem), [problem]);
  const onHighlight = useCallback((r: Range | null) => usePlay.getState().setHighlight(r), []);
  const hintsRevealed = progress?.hintsUsed ?? 0;
  const tab = play.tab === "feedback" ? "feedback" : "results";

  const problemPanel = (
    <>
      <div className="flex min-h-0 flex-1 flex-col">
        <ProblemPanel
          problem={problem}
          solved={!!progress?.solved}
          hintsRevealed={hintsRevealed}
          conceptsTab
          onRevealHint={() => revealHint(problem.slug, hintsRevealed + 1)}
        />
      </div>
      <nav
        aria-label="Problem navigation"
        className="border-border flex items-center justify-between gap-2 border-t px-3 py-2 text-xs"
      >
        {nav.prev ? (
          <Link
            href={`/problems/${nav.prev.slug}`}
            className="text-ink-muted hover:text-foreground inline-flex min-w-0 items-center gap-1 transition-colors"
          >
            <ChevronLeft size={14} className="shrink-0" />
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
            <span className="truncate">{nav.next.title}</span>
            <ChevronRight size={14} className="shrink-0" />
          </Link>
        ) : null}
      </nav>
    </>
  );

  const editorPanel = (
    <>
      <div className="min-h-[200px] flex-[1.3] lg:min-h-0">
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
      <div className="border-border flex flex-wrap items-center gap-2 border-y px-3 py-2">
        <Button
          variant="solid"
          onClick={run}
          disabled={!ready || !!play.busy}
          data-testid="run"
          aria-keyshortcuts="Control+Enter Meta+Enter"
        >
          <Play size={13} /> Run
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
        <button
          type="button"
          onClick={() => play.setSql(problem.starterQuery)}
          className="text-ink-muted hover:bg-surface-2 hover:text-foreground ml-auto inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 text-xs transition-colors"
          title="Reset to the starter query"
        >
          <Restart size={13} /> Reset
        </button>
        <span className="text-ink-muted hidden w-full text-[11px] xl:inline">
          <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> replays, add <Kbd>Shift</Kbd> to submit
        </span>
      </div>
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
                caption={problem.kind === "mutation" ? "Table after the DELETE" : "Query result"}
                testId="results-table"
              />
            ) : (
              <p className="text-ink-muted text-sm">
                {problem.kind === "mutation"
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
                ) : null}
              </div>
            ) : null}
            {play.verdict ? (
              <VerdictPanel verdict={play.verdict} attempts={progress?.attempts ?? 0} />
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

  return (
    <div className="mx-auto flex w-full max-w-[1920px] flex-1 flex-col gap-3 px-3 pt-1 pb-3 sm:px-5 lg:h-[calc(100dvh-4.5rem)] lg:min-h-[640px] lg:flex-none">
      {degraded ? (
        <p
          role="status"
          className="border-warning/40 text-warning rounded-lg border px-3 py-2 text-sm"
        >
          {degraded}
        </p>
      ) : null}
      <PanelLayout
        panels={{
          problem: { title: "Problem", children: problemPanel },
          canvas: {
            title: "Canvas",
            children: (
              <FlowCanvas
                ref={canvas}
                flow={flow}
                note={play.previewNote}
                sql={play.sql}
                reducedMotion={reduced}
                onHighlight={onHighlight}
              />
            ),
          },
          editor: {
            title: problem.kind === "mutation" ? "Statement" : "Query",
            children: editorPanel,
          },
        }}
      />
    </div>
  );
}
