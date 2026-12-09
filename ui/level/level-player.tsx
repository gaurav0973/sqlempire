"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Level, LevelSummary } from "@/content/schema";
import { getEngine } from "@/engine/client";
import { usePlay } from "@/store/use-play";
import { useProgress } from "@/store/use-progress";
import { isUnlocked } from "@/store/rules";
import type { Stage } from "@/visualizer/types";
import { useReducedMotionPref } from "../use-reduced-motion";
import { Badge, Button, Kbd, TabPanel, Tabs } from "../primitives";
import { Check, ChevronLeft, ChevronRight, Eye, Play, Restart, Sparkles, TableIcon, Target } from "../icons";
import { ErrorCard } from "../error-card";
import { ResultTable } from "../result-table";
import { Stars } from "../stars";
import { VerdictPanel } from "../verdict-panel";
import { Celebration } from "./celebration";
import { LevelBrief } from "./level-brief";
import { LockGate } from "./lock-gate";

const SqlEditor = dynamic(() => import("../sql-editor").then((m) => m.SqlEditor), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse rounded-lg bg-surface-2" aria-label="Loading editor" />,
});
const Player = dynamic(() => import("@/visualizer/components/player").then((m) => m.Player), {
  ssr: false,
  loading: () => <div className="h-48 animate-pulse rounded-lg bg-surface-2" aria-label="Loading visualizer" />,
});

export interface LevelNav {
  prev?: LevelSummary;
  next?: LevelSummary;
}

export function LevelPlayer({ level, nav }: { level: Level; nav: LevelNav }) {
  const hydrated = useProgress((s) => s.hydrated);
  const progress = useProgress((s) => s.state.levels[String(level.id)]);
  const jumpAhead = useProgress((s) => s.state.jumpAhead);
  const levels = useProgress((s) => s.state.levels);
  const speed = useProgress((s) => s.state.settings.speed);
  const setSettings = useProgress((s) => s.setSettings);
  const revealHint = useProgress((s) => s.revealHint);
  const degraded = useProgress((s) => s.degradedReason);
  const reduced = useReducedMotionPref();

  const play = usePlay();
  const [ready, setReady] = useState(false);

  // Initialise the session once progress is loaded (to restore the last query).
  useEffect(() => {
    if (!hydrated) return;
    const saved = useProgress.getState().level(level.id)?.lastQuery;
    usePlay.getState().init(level, saved ?? level.starterQuery);
    setReady(true);
    // Download/compile the SQL engine while the learner reads the brief.
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(() => void getEngine().warmUp());
    else setTimeout(() => void getEngine().warmUp(), 300);
  }, [hydrated, level]);

  const schema = useMemo(() => Object.fromEntries(level.tables.map((t) => [t.name, t.columns.map((c) => c.name)])), [level.tables]);
  const run = useCallback(() => void usePlay.getState().run(level), [level]);
  const submit = useCallback(() => void usePlay.getState().submit(level), [level]);
  const onStageChange = useCallback((s: Stage | null) => usePlay.getState().setHighlight(s?.range ?? null), []);
  const unlocked = !hydrated || isUnlocked(level.id, { levels, jumpAhead });
  const hintsRevealed = progress?.hintsUsed ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-3 px-3 py-3 sm:px-5 lg:h-[calc(100dvh-3.5rem)] lg:min-h-[640px]">
      {degraded ? (
        <p role="status" className="rounded-lg border border-gold/50 bg-gold-soft px-3 py-2 text-sm text-gold-ink">
          {degraded}
        </p>
      ) : null}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] xl:grid-cols-[minmax(300px,360px)_minmax(360px,0.9fr)_minmax(460px,1.25fr)]">
        {/* Left: brief */}
        <aside className="card flex min-h-0 flex-col p-4 lg:row-span-2 xl:row-span-1" aria-label="Level brief">
          <LevelBrief
            level={level}
            hintsRevealed={hintsRevealed}
            onRevealHint={() => revealHint(level.id, hintsRevealed + 1)}
          />
          <nav aria-label="Level navigation" className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
            {nav.prev ? (
              <Link href={`/level/${nav.prev.id}`} className="inline-flex items-center gap-1 rounded text-ink-muted hover:text-ink">
                <ChevronLeft size={16} /> <span className="sr-only">Previous level: </span>
                {nav.prev.id}. {nav.prev.title}
              </Link>
            ) : (
              <span />
            )}
            {nav.next ? (
              <Link href={`/level/${nav.next.id}`} className="inline-flex items-center gap-1 rounded text-ink-muted hover:text-ink">
                <span className="sr-only">Next level: </span>
                {nav.next.id}. {nav.next.title} <ChevronRight size={16} />
              </Link>
            ) : null}
          </nav>
        </aside>

        {/* Center: editor */}
        <section className="card flex min-h-[300px] flex-col overflow-hidden" aria-label="Query editor">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
            <h2 className="text-sm font-semibold">Your query</h2>
            {progress?.completed ? (
              <span className="inline-flex items-center gap-1.5">
                <Badge tone="success">
                  <Check size={12} /> Solved
                </Badge>
                <Stars count={progress.stars} />
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => play.setSql(level.starterQuery)}
              className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs text-ink-muted hover:bg-surface-2 hover:text-ink"
              title="Reset to the starter query"
            >
              <Restart size={13} /> Reset
            </button>
          </div>
          <div className="min-h-[180px] flex-1 lg:min-h-0">
            {ready ? (
              <SqlEditor value={play.sql} onChange={play.setSql} onRun={run} onCheck={submit} schema={schema} highlight={play.highlight} label={`SQL editor for level ${level.id}`} />
            ) : (
              <div className="h-full animate-pulse bg-surface-2" />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5">
            <Button variant="primary" onClick={run} disabled={!ready || !!play.busy} data-testid="run" aria-keyshortcuts="Control+Enter Meta+Enter">
              <Play size={14} /> {play.busy === "run" ? "Running…" : "Run & visualize"}
            </Button>
            <Button variant="gold" onClick={submit} disabled={!ready || !!play.busy} data-testid="submit" aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter">
              <Target size={14} /> {play.busy === "check" ? "Checking…" : "Submit answer"}
            </Button>
            <span className="ml-auto hidden text-xs text-ink-muted sm:inline">
              <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd> run · <Kbd>Ctrl</Kbd>+<Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> submit
            </span>
          </div>
          {play.looksRight && !play.verdict?.pass ? (
            <p role="status" className="flex items-center gap-2 border-t border-success/30 bg-success-soft px-3 py-2 text-sm text-success" data-testid="looks-right">
              <Sparkles size={15} /> This looks correct! Submit your answer to claim the victory.
            </p>
          ) : null}
          {play.lint.length ? (
            <ul className="border-t border-gold/40 bg-gold-soft/60 px-3 py-2 text-xs text-gold-ink">
              {play.lint.map((l) => (
                <li key={l}>⚠ {l}</li>
              ))}
            </ul>
          ) : null}
        </section>

        {/* Right: output */}
        <section className="card flex min-h-[320px] flex-col overflow-hidden lg:col-start-2 xl:col-start-auto" aria-label="Output">
          <div className="flex items-center gap-2 border-b border-line px-2 py-1.5">
            <Tabs
              idPrefix="out"
              label="Output"
              value={play.tab}
              onChange={play.setTab}
              tabs={[
                { id: "visualize", label: <><Eye size={14} /> Visualize</> },
                { id: "results", label: <><TableIcon size={14} /> Results</>, badge: play.final ? <span className="text-[10px] text-ink-muted">{play.final.rows.length}</span> : undefined },
                { id: "feedback", label: <><Target size={14} /> Feedback</> },
              ]}
            />
            {play.ms !== null ? <span className="ml-auto pr-1 text-[11px] text-ink-muted">{play.ms} ms</span> : null}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3" aria-busy={!!play.busy}>
            {play.error ? (
              <div className="mb-3">
                <ErrorCard error={play.error} />
              </div>
            ) : null}
            <TabPanel idPrefix="out" id="visualize" active={play.tab === "visualize"} className="outline-none">
              {play.viz?.supported ? (
                <Player key={play.runId} stages={play.viz.stages} speed={speed} onSpeedChange={(s) => setSettings({ speed: s })} reducedMotion={reduced} onStageChange={onStageChange} />
              ) : play.viz && play.final ? (
                <div className="flex flex-col gap-3">
                  <p className="rounded-lg border border-info/40 bg-info-soft px-3 py-2 text-sm text-ink" data-testid="viz-unsupported">
                    {play.viz.reason}
                  </p>
                  <ResultTable columns={play.final.columns} rows={play.final.rows} truncated={play.final.truncated} caption="Query result" />
                </div>
              ) : !play.error ? (
                <EmptyOutput />
              ) : null}
            </TabPanel>
            <TabPanel idPrefix="out" id="results" active={play.tab === "results"} className="outline-none">
              {play.final ? (
                <ResultTable columns={play.final.columns} rows={play.final.rows} truncated={play.final.truncated} caption="Query result" testId="results-table" />
              ) : !play.error ? (
                <EmptyOutput />
              ) : null}
            </TabPanel>
            <TabPanel idPrefix="out" id="feedback" active={play.tab === "feedback"} className="outline-none">
              {play.verdict ? (
                <VerdictPanel verdict={play.verdict} attempts={progress?.attempts ?? 0} />
              ) : !play.error ? (
                <p className="text-sm text-ink-muted">Press “Submit answer” when you think your query solves the task. You&apos;ll get specific feedback on what&apos;s different.</p>
              ) : null}
            </TabPanel>
          </div>
        </section>
      </div>

      {play.completion ? (
        <Celebration
          result={play.completion.result}
          xpBefore={play.completion.xpBefore}
          nextHref={nav.next ? `/level/${nav.next.id}` : undefined}
          nextTitle={nav.next?.title}
          onClose={play.dismissCompletion}
          reducedMotion={reduced}
        />
      ) : null}
      {!unlocked ? <LockGate levelId={level.id} /> : null}
    </div>
  );
}

function EmptyOutput() {
  return (
    <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center text-sm text-ink-muted">
      <Eye size={28} className="text-line-strong" />
      <p>
        Press <strong className="text-ink">Run &amp; visualize</strong> to watch your query move through each step.
      </p>
    </div>
  );
}
