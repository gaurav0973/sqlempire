"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type {
  InterviewQuestion,
  LessonSummary,
  ProblemSummary,
  PublicLesson,
} from "@/content/schema";
import { lessonChecker } from "@/store/checker";
import { lessonSink } from "@/store/sinks";
import { usePlay, type Playable } from "@/store/use-play";
import { useHydrateProgress, useProgress } from "@/store/use-progress";
import type { FlowCanvasHandle } from "../canvas/flow-canvas";
import { CanvasWorkspace } from "../canvas/canvas-workspace";
import { EditorPane } from "../canvas/editor-pane";
import { PrevNextNav, type Neighbours } from "../canvas/prev-next-nav";
import { LessonPanel } from "./lesson-panel";
import { LessonOutput, type TaskResult } from "./lesson-output";

/**
 * A lesson page: runs the lesson's tables through the play store, has the server check the active task
 * (the browser never gets the solutions), and fills the shared canvas workspace with the lesson panel and
 * the editor.
 */
export function LearnWorkspace({
  lesson,
  total,
  nav,
  practice,
  interview,
}: {
  lesson: PublicLesson;
  total: number;
  nav: Neighbours<LessonSummary>;
  practice: ProblemSummary[];
  interview: InterviewQuestion[];
}) {
  const slug = usePlay((s) => s.slug);
  const done = useProgress((s) => s.state.lessons[lesson.slug]) ?? [];
  const canvas = useRef<FlowCanvasHandle>(null);
  const [active, setActive] = useState(0);
  const [result, setResult] = useState<TaskResult | null>(null);
  const checking = usePlay((s) => s.busy === "check");
  useHydrateProgress();

  // A lesson looks like a problem to the play store. Its sink saves nothing but a passed task.
  const playable = useMemo<Playable>(
    () => ({
      slug: `learn:${lesson.slug}`,
      tables: lesson.tables,
      kind: lesson.kind,
      checkQuery: lesson.checkQuery,
    }),
    [lesson],
  );
  // Run and Check both ask the server about the task that is open.
  const withTask = useMemo<Playable>(
    () => ({ ...playable, check: lessonChecker(lesson.slug, active) }),
    [playable, lesson.slug, active],
  );
  const ready = slug === playable.slug;

  useEffect(() => {
    usePlay.getState().init(playable, lesson.starterQuery);
    void usePlay.getState().preview();
  }, [playable, lesson.starterQuery]);

  const run = useCallback(() => {
    canvas.current?.replay();
    void usePlay.getState().run(withTask);
  }, [withTask]);

  const check = useCallback(async () => {
    const task = lesson.tasks[active];
    if (!task || checking) return;
    await usePlay.getState().submit({ ...withTask, sink: lessonSink(lesson.slug, active) });
    setResult({ task: active });
  }, [lesson, active, checking, withTask]);

  const verdict = usePlay((s) => s.verdict);
  const passedTask = result && verdict?.pass ? result.task : null;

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
                // A new task starts with an empty editor and a clean output, not the last task's query.
                if (i !== active) {
                  usePlay.getState().init(playable, "");
                  void usePlay.getState().preview();
                }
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
