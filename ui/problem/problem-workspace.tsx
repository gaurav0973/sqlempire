"use client";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Concept, ProblemSummary, PublicProblem } from "@/content/schema";
import { usePlay } from "@/store/use-play";
import { problemChecker } from "@/store/checker";
import { problemSink } from "@/store/sinks";
import { useHydrateProgress, useProgress } from "@/store/use-progress";
import type { FlowCanvasHandle } from "../canvas/flow-canvas";
import { CanvasWorkspace } from "../canvas/canvas-workspace";
import { EditorPane } from "../canvas/editor-pane";
import { PrevNextNav, type Neighbours } from "../canvas/prev-next-nav";
import { ProblemPanel } from "./problem-panel";
import { ProblemOutput } from "./problem-output";

export type ProblemNav = Neighbours<ProblemSummary>;

/**
 * A problem page: wires the problem to the play store and saved progress, and fills the shared
 * canvas workspace with the problem panel and the editor.
 */
export function ProblemWorkspace({
  problem,
  concepts,
  nav,
}: {
  problem: PublicProblem;
  concepts: Concept[];
  nav: ProblemNav;
}) {
  useHydrateProgress();
  const hydrated = useProgress((s) => s.hydrated);
  const progress = useProgress((s) => s.state.problems[problem.slug]);
  const revealHint = useProgress((s) => s.revealHint);
  const degraded = useProgress((s) => s.degradedReason);
  const slug = usePlay((s) => s.slug);
  const busy = usePlay((s) => s.busy);
  const ready = hydrated && slug === problem.slug;
  // Answers are checked by the server; attempts, solves and the saved query go to progress through the sink.
  const playable = useMemo(
    () => ({
      ...problem,
      check: problemChecker(problem.slug),
      sink: problemSink(problem.slug, () => usePlay.getState().sql),
    }),
    [problem],
  );
  const canvas = useRef<FlowCanvasHandle>(null);

  // Restore the last query once progress has loaded, and draw it straight away.
  useEffect(() => {
    if (!hydrated) return;
    const saved = useProgress.getState().problem(problem.slug)?.lastQuery;
    usePlay.getState().init(playable, saved ?? problem.starterQuery);
    void usePlay.getState().preview();
  }, [hydrated, problem, playable]);

  const run = useCallback(() => {
    canvas.current?.replay();
    void usePlay.getState().run(playable);
  }, [playable]);
  const submit = useCallback(() => void usePlay.getState().submit(playable), [playable]);
  const hintsRevealed = progress?.hintsUsed ?? 0;

  return (
    <CanvasWorkspace
      tables={problem.tables}
      ready={ready}
      canvas={canvas}
      banner={
        degraded ? (
          <p
            role="status"
            className="border-warning/40 text-warning rounded-lg border px-3 py-2 text-sm"
          >
            {degraded}
          </p>
        ) : null
      }
      left={{
        title: "Problem",
        children: (
          <>
            <div className="flex min-h-0 flex-1 flex-col">
              <ProblemPanel
                problem={problem}
                solved={!!progress?.solved}
                hintsRevealed={hintsRevealed}
                concepts={concepts}
                next={nav.next}
                attempts={progress?.attempts ?? 0}
                onRevealHint={() => revealHint(problem.slug, hintsRevealed + 1)}
              />
            </div>
            <PrevNextNav nav={nav} basePath="/problems" noun="problem" />
          </>
        ),
      }}
      editor={{
        title: problem.kind === "mutation" ? "Statement" : "Query",
        children: (
          <EditorPane
            tables={problem.tables}
            ready={ready}
            label={`SQL editor for ${problem.title}`}
            starterQuery={problem.starterQuery}
            onRun={run}
            check={{
              run: submit,
              label: "Submit",
              busy: busy === "check",
              testId: "submit",
            }}
          >
            <ProblemOutput problem={problem} />
          </EditorPane>
        ),
      }}
    />
  );
}
