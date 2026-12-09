"use client";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Viz } from "@/visualizer/types";
import { buildFlow, flowKey, type Flow, type FlowInputTable } from "@/visualizer/flow";
import { usePlay } from "@/store/use-play";
import { useLayout } from "@/store/use-layout";
import type { FlowCanvasHandle } from "./flow-canvas";

/** How long the editor must be still before the canvas follows what was typed. */
export const PREVIEW_DELAY_MS = 350;

/**
 * The picture for the current query. It keeps the last good flow while the SQL is half-typed or
 * unsupported, and returns the same object for the same picture so a repeat preview does not restart
 * the animation.
 */
export function useFlow(viz: Viz | null, inputs: FlowInputTable[]): Flow {
  const built = useMemo(
    () => (viz?.supported ? buildFlow(viz.stages, inputs) : null),
    [viz, inputs],
  );
  const [kept, setKept] = useState<Flow | null>(null);
  const keptSame = !!built && !!kept && flowKey(kept) === flowKey(built);
  if (built && !keptSame) setKept(built);
  const bare = useMemo(() => buildFlow([], inputs), [inputs]);
  return built ? (keptSame ? kept : built) : (kept ?? bare);
}

/**
 * Live canvas: redraw shortly after typing stops, and replay each new picture so the change is watched
 * left to right instead of appearing at once.
 */
export function useLiveCanvas(
  ready: boolean,
  sql: string,
  flow: Flow,
  canvas: RefObject<FlowCanvasHandle | null>,
) {
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => void usePlay.getState().preview(), PREVIEW_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [sql, ready]);

  const firstFlow = useRef(true);
  useEffect(() => {
    if (firstFlow.current) {
      firstFlow.current = false;
      return;
    }
    canvas.current?.replay();
  }, [flow, canvas]);
}

/**
 * Alt+1 / 2 / 3 jump between the left panel, the canvas and the editor, so the whole page works without
 * a mouse. A folded panel is opened first.
 */
export function usePanelShortcuts() {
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
}
