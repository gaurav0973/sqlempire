"use client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  clampWidth,
  COLLAPSED_PX,
  useLayout,
  type PanelId,
  type SidePanel,
} from "@/store/use-layout";
import { ChevronLeft, ChevronRight, PanelFold } from "../icons";

export interface PanelSpec {
  title: string;
  /** Extra controls shown in the panel's title bar. */
  actions?: ReactNode;
  children: ReactNode;
}

const iconBtn =
  "text-ink-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-focus inline-flex size-6 cursor-pointer items-center justify-center rounded transition-colors disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent";

/**
 * Three panels in a row that the learner can resize (drag the divider, or focus it and use the arrow
 * keys), fold away, and swap sideways. The canvas is the flexible one; the side panels have a width.
 * Below the `lg` breakpoint they simply stack.
 */
export function PanelLayout({ panels }: { panels: Record<PanelId, PanelSpec> }) {
  const order = useLayout((s) => s.order);
  const widths = useLayout((s) => s.widths);
  const collapsed = useLayout((s) => s.collapsed);
  const move = useLayout((s) => s.move);
  const toggle = useLayout((s) => s.toggle);
  const setWidth = useLayout((s) => s.setWidth);
  const reset = useLayout((s) => s.reset);

  useEffect(() => {
    void useLayout.persist.rehydrate();
  }, []);

  // Width while a divider is being dragged; committed to the store on release.
  const [drag, setDrag] = useState<{ id: SidePanel; w: number } | null>(null);
  const start = useRef<{ x: number; w: number; id: SidePanel; sign: 1 | -1 } | null>(null);

  const widthOf = (id: SidePanel) => (drag?.id === id ? drag.w : widths[id]);

  /** Which side panel a divider resizes: the one next to it that is not the canvas. */
  const target = (i: number): { id: SidePanel; sign: 1 | -1 } | null => {
    const left = order[i]!;
    const right = order[i + 1]!;
    if (left !== "canvas" && !collapsed[left]) return { id: left, sign: 1 };
    if (right !== "canvas" && !collapsed[right]) return { id: right, sign: -1 };
    return null;
  };

  const onPointerDown = (i: number) => (e: PointerEvent<HTMLDivElement>) => {
    const t = target(i);
    if (!t) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, w: widths[t.id], ...t };
    setDrag({ id: t.id, w: widths[t.id] });
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    setDrag({ id: s.id, w: clampWidth(s.w + (e.clientX - s.x) * s.sign) });
  };
  const onPointerUp = () => {
    if (drag) setWidth(drag.id, drag.w);
    start.current = null;
    setDrag(null);
  };
  const onKeyDown = (i: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    const t = target(i);
    if (!t || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    setWidth(t.id, widths[t.id] + dir * t.sign * (e.shiftKey ? 80 : 20));
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row lg:gap-0"
      data-testid="panel-layout"
    >
      {order.map((id, i) => {
        const spec = panels[id];
        const isCanvas = id === "canvas";
        const side = isCanvas ? null : (id as SidePanel);
        const folded = side ? collapsed[side] : false;
        return (
          <div key={id} className="contents">
            <section
              aria-label={spec.title}
              data-panel={id}
              className={`card flex min-h-0 min-w-0 flex-col overflow-hidden ${
                isCanvas ? "min-h-[420px] lg:min-h-0 lg:flex-1" : "lg:flex-none"
              } ${folded ? "lg:w-[var(--w)]" : side ? "lg:w-[var(--w)]" : ""}`}
              style={
                {
                  "--w": `${folded ? COLLAPSED_PX : side ? widthOf(side) : 0}px`,
                  // The canvas can cover the window (`position: fixed`), and any backdrop-filter on an
                  // ancestor would make that cover only this panel. It has no use for a blur anyway.
                  ...(isCanvas ? { backdropFilter: "none" } : null),
                } as CSSProperties
              }
            >
              <header
                className={`border-border flex shrink-0 items-center gap-1 border-b px-2 py-1 ${
                  folded ? "lg:flex-col lg:border-b-0 lg:py-2" : ""
                }`}
              >
                <h2
                  className={`text-sm font-medium ${
                    folded ? "lg:order-last lg:mt-1 lg:[writing-mode:vertical-rl]" : ""
                  }`}
                >
                  {spec.title}
                </h2>
                <div
                  className={`ml-auto flex items-center gap-0.5 ${folded ? "lg:ml-0 lg:flex-col" : ""}`}
                >
                  {!folded ? spec.actions : null}
                  <button
                    type="button"
                    className={`${iconBtn} hidden lg:inline-flex`}
                    onClick={() => move(id, -1)}
                    disabled={i === 0}
                    aria-label={`Move ${spec.title} left`}
                    title="Move left"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    className={`${iconBtn} hidden lg:inline-flex`}
                    onClick={() => move(id, 1)}
                    disabled={i === order.length - 1}
                    aria-label={`Move ${spec.title} right`}
                    title="Move right"
                  >
                    <ChevronRight size={14} />
                  </button>
                  {side ? (
                    <button
                      type="button"
                      className={iconBtn}
                      onClick={() => toggle(side)}
                      aria-expanded={!folded}
                      aria-label={folded ? `Show ${spec.title}` : `Hide ${spec.title}`}
                      title={folded ? "Show" : "Hide"}
                    >
                      <PanelFold size={14} className={folded ? "rotate-180" : ""} />
                    </button>
                  ) : null}
                </div>
              </header>
              {/* Kept mounted while folded, so the editor keeps its cursor and undo history. */}
              <div className={`flex min-h-0 flex-1 flex-col ${folded ? "hidden" : ""}`}>
                {spec.children}
              </div>
            </section>
            {i < order.length - 1 ? (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize panels"
                tabIndex={target(i) ? 0 : -1}
                onPointerDown={onPointerDown(i)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onKeyDown={onKeyDown(i)}
                onDoubleClick={reset}
                title="Drag to resize, double-click to reset the layout"
                className={`group hidden w-3 shrink-0 touch-none items-stretch justify-center focus-visible:outline-none lg:flex ${
                  target(i) ? "cursor-col-resize" : "cursor-default"
                }`}
              >
                <span
                  className={`my-3 w-px rounded-full transition-colors ${
                    drag ? "bg-line-strong" : "bg-transparent"
                  } ${target(i) ? "group-hover:bg-line-strong group-focus-visible:bg-highlight" : ""}`}
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
