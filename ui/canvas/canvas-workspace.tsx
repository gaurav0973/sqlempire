"use client";
import { useCallback, useMemo, type ReactNode, type RefObject } from "react";
import type { Table } from "@/content/schema";
import { tableShapes } from "@/content/tables";
import { usePlay } from "@/store/use-play";
import type { Range } from "@/visualizer/types";
import { useReducedMotionPref } from "../use-reduced-motion";
import { FlowCanvas, type FlowCanvasHandle } from "./flow-canvas";
import { PanelLayout } from "./panel-layout";
import { useFlow, useLiveCanvas, usePanelShortcuts } from "./use-flow";

interface Pane {
  title: string;
  children: ReactNode;
}

/**
 * The three-panel page shared by problems and lessons: a left panel, the live canvas for the current
 * query, and the editor. It owns the canvas side (the picture, live preview, clause highlighting and
 * the panel shortcuts); the caller owns what goes in the two side panels.
 */
export function CanvasWorkspace({
  tables,
  ready,
  canvas,
  left,
  editor,
  banner,
}: {
  tables: Table[];
  /** The play store holds this page's session, so previews may run. */
  ready: boolean;
  canvas: RefObject<FlowCanvasHandle | null>;
  left: Pane;
  editor: Pane;
  /** A status line above the panels, such as a storage warning. */
  banner?: ReactNode;
}) {
  const reduced = useReducedMotionPref();
  const play = usePlay();
  const inputs = useMemo(() => tableShapes(tables), [tables]);
  const flow = useFlow(play.viz, inputs);
  useLiveCanvas(ready, play.sql, flow, canvas);
  usePanelShortcuts();
  const onHighlight = useCallback((r: Range | null) => usePlay.getState().setHighlight(r), []);

  return (
    <div className="mx-auto flex w-full max-w-[1920px] flex-1 flex-col gap-3 px-3 pt-1 pb-3 sm:px-5 lg:h-[calc(100dvh-4.5rem)] lg:min-h-[640px] lg:flex-none">
      {banner}
      <PanelLayout
        panels={{
          problem: left,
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
          editor,
        }}
      />
    </div>
  );
}
