"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { InterviewQuestion, Lesson, LessonSummary, ProblemSummary } from "@/content/schema";
import { getEngine } from "@/engine/client";
import { usePlay, type Playable } from "@/store/use-play";
import { useHydrateProgress, useProgress } from "@/store/use-progress";
import type { FlowCanvasHandle } from "../canvas/flow-canvas";
import { CanvasWorkspace } from "../canvas/canvas-workspace";
import { EditorPane } from "../canvas/editor-pane";
import { PrevNextNav, type Neighbours } from "../canvas/prev-next-nav";
import { LessonPanel } from "./lesson-panel";
import { LessonOutput, type TaskResult } from "./lesson-output";

/**
 * A lesson page: runs the lesson's tables through the play store, checks the active task against its
 * own solution, and fills the shared canvas workspace with the lesson panel and the editor.
 */
export function LearnWorkspace({
  lesson,
  total,
  nav,
  practice,
  interview,
}: {
  lesson: Lesson;
  total: number;
  nav: Neighbours<LessonSummary>;
  practice: ProblemSummary[];
  interview: InterviewQuestion[];
}) {
  const slug = usePlay((s) => s.slug);
  const done = useProgress((s) => s.state.lessons[lesson.slug]) ?? [];
  const completeTask = useProgress((s) => s.completeTask);
  const canvas = useRef<FlowCanvasHandle>(null);
  const [active, setActive] = useState(0);
  const [result, setResult] = useState<TaskResult | null>(null);
  const [checking, setChecking] = useState(false);
  useHydrateProgress();

  // A lesson looks like a problem to the play store, under a slug that is never saved as progress.
  const playable = useMemo<Playable>(
    () => ({
      slug: `learn:${lesson.slug}`,
      tables: lesson.tables,
      kind: lesson.kind,
      checkQuery: lesson.checkQuery,
      solutions: lesson.tasks.map((t) => t.solution),
      orderMatters: false,
      checkColumnNames: true,
    }),
    [lesson],
  );
  const ready = slug === playable.slug;

  useEffect(() => {
    usePlay.getState().init(playable, lesson.starterQuery);
    void usePlay.getState().preview();
  }, [playable, lesson.starterQuery]);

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

  const passedTask = result?.out.ok && result.out.verdict.pass ? result.task : null;

  return (
    <CanvasWorkspace
      tables={lesson.tables}
      ready={ready}
      canvas={canvas}
      left={{
        title: "Lesson",
        children: (
          <>
            <LessonPanel
              lesson={lesson}
              total={total}
              doneTasks={done}
              active={active}
              onPickTask={(i) => {
                setActive(i);
                setResult(null);
              }}
              passedTask={passedTask}
              practice={practice}
              interview={interview}
              next={nav.next}
            />
            <PrevNextNav
              nav={nav}
              basePath="/learn"
              noun="lesson"
              start={
                <Link
                  href="/learn"
                  className="text-ink-muted hover:text-foreground transition-colors"
                >
                  All lessons
                </Link>
              }
            />
          </>
        ),
      }}
      editor={{
        title: "Query",
        children: (
          <EditorPane
            tables={lesson.tables}
            ready={ready}
            label={`SQL editor for the ${lesson.title} lesson`}
            starterQuery={lesson.starterQuery}
            onRun={run}
            check={{
              run: () => void check(),
              label: `Check task ${active + 1}`,
              verb: "check",
              busy: checking,
              testId: "check",
            }}
          >
            <LessonOutput result={result} />
          </EditorPane>
        ),
      }}
    />
  );
}
