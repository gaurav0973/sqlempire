"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Lesson, LessonSummary, ProblemSummary } from "@/content/schema";
import { getEngine } from "@/engine/client";
import { usePlay, type Playable } from "@/store/use-play";
import { useLearn } from "@/store/use-learn";
import type { FlowInputTable } from "@/visualizer/flow";
import type { Range } from "@/visualizer/types";
import { useReducedMotionPref } from "../use-reduced-motion";
import { Button, Kbd } from "../primitives";
import { Check, Play, Restart } from "../icons";
import { ErrorCard } from "../error-card";
import { ResultTable } from "../result-table";
import { VerdictPanel } from "../verdict-panel";
import { FlowCanvas, type FlowCanvasHandle } from "../canvas/flow-canvas";
import { PanelLayout } from "../canvas/panel-layout";
import { useFlow, useLiveCanvas, usePanelShortcuts } from "../canvas/use-flow";
import { LessonPanel, type TaskResult } from "./lesson-panel";

const SqlEditor = dynamic(() => import("../sql-editor").then((m) => m.SqlEditor), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-full animate-pulse" aria-label="Loading editor" />,
});

export function LearnWorkspace({
  lesson,
  total,
  nav,
  practice,
}: {
  lesson: Lesson;
  total: number;
  nav: { prev?: LessonSummary; next?: LessonSummary };
  practice: ProblemSummary[];
}) {
  const reduced = useReducedMotionPref();
  const play = usePlay();
  const done = useLearn((s) => s.done[lesson.slug]) ?? [];
  const completeTask = useLearn((s) => s.completeTask);
  const canvas = useRef<FlowCanvasHandle>(null);
  const [active, setActive] = useState(0);
  const [result, setResult] = useState<TaskResult | null>(null);
  const [checking, setChecking] = useState(false);

  // A lesson looks like a problem to the play store, under a slug that is never saved as progress.
  const playable = useMemo<Playable>(
    () => ({
      slug: `learn:${lesson.slug}`,
      tables: lesson.tables,
      kind: "query",
      solutions: lesson.tasks.map((t) => t.solution),
      orderMatters: false,
      checkColumnNames: true,
    }),
    [lesson],
  );
  const ready = play.slug === playable.slug;

  useEffect(() => {
    void useLearn.persist.rehydrate();
  }, []);
  useEffect(() => {
    usePlay.getState().init(playable, lesson.starterQuery);
    void usePlay.getState().preview();
  }, [playable, lesson.starterQuery]);

  usePanelShortcuts();

  const inputs = useMemo<FlowInputTable[]>(
    () =>
      lesson.tables.map((t) => ({
        name: t.name,
        columns: t.columns.map((c) => c.name),
        rows: t.rows,
      })),
    [lesson.tables],
  );
  const flow = useFlow(play.viz, inputs);
  useLiveCanvas(ready, play.sql, flow, canvas);

  const schema = useMemo(
    () => Object.fromEntries(lesson.tables.map((t) => [t.name, t.columns.map((c) => c.name)])),
    [lesson.tables],
  );
  const run = useCallback(() => {
    canvas.current?.replay();
    void usePlay.getState().run(playable);
  }, [playable]);

  const check = useCallback(async () => {
    const task = lesson.tasks[active];
    if (!task || checking) return;
    setChecking(true);
    const out = await getEngine().check(usePlay.getState().sql, {
      solutions: [task.solution],
      orderMatters: task.orderMatters ?? false,
      checkColumnNames: task.checkColumnNames ?? true,
    });
    setResult({ task: active, out });
    setChecking(false);
    if (out.ok && out.verdict.pass) completeTask(lesson.slug, active);
  }, [lesson, active, checking, completeTask]);

  const onHighlight = useCallback((r: Range | null) => usePlay.getState().setHighlight(r), []);

  const editorPanel = (
    <>
      <div className="min-h-[200px] flex-[1.3] lg:min-h-0">
        {ready ? (
          <SqlEditor
            value={play.sql}
            onChange={play.setSql}
            onRun={run}
            onCheck={check}
            schema={schema}
            highlight={play.highlight}
            label={`SQL editor for the ${lesson.title} lesson`}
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
          onClick={check}
          disabled={!ready || checking}
          data-testid="check"
          aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
        >
          <Check size={14} /> {checking ? "Checking" : `Check task ${active + 1}`}
        </Button>
        <button
          type="button"
          onClick={() => play.setSql(lesson.starterQuery)}
          className="text-ink-muted hover:bg-surface-2 hover:text-foreground ml-auto inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 text-xs transition-colors"
          title="Reset to the starter query"
        >
          <Restart size={13} /> Reset
        </button>
        <span className="text-ink-muted hidden w-full text-[11px] xl:inline">
          <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> replays, add <Kbd>Shift</Kbd> to check
        </span>
      </div>
      <div className="min-h-[150px] flex-1 overflow-y-auto p-3 lg:min-h-0">
        {play.error ? (
          <div className="mb-3">
            <ErrorCard error={play.error} />
          </div>
        ) : null}
        {result?.out.ok === false ? (
          <div className="mb-3">
            <ErrorCard error={result.out.error} />
          </div>
        ) : null}
        {result && result.out.ok ? (
          <div className="mb-3">
            <p className="text-ink-muted mb-1.5 text-xs">Task {result.task + 1}</p>
            <VerdictPanel verdict={result.out.verdict} attempts={0} />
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
    </>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1920px] flex-1 flex-col gap-3 px-3 pt-1 pb-3 sm:px-5 lg:h-[calc(100dvh-4.5rem)] lg:min-h-[640px] lg:flex-none">
      <PanelLayout
        panels={{
          problem: {
            title: "Lesson",
            children: (
              <LessonPanel
                lesson={lesson}
                total={total}
                doneTasks={done}
                active={active}
                onPickTask={(i) => {
                  setActive(i);
                  setResult(null);
                }}
                result={result}
                practice={practice}
                nav={nav}
              />
            ),
          },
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
          editor: { title: "Query", children: editorPanel },
        }}
      />
    </div>
  );
}
