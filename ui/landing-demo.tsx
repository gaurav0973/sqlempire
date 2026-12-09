"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Flow } from "@/visualizer/flow";
import type { Range } from "@/visualizer/types";
import { FlowCanvas, type FlowCanvasHandle } from "./canvas/flow-canvas";
import { useReducedMotionPref } from "./use-reduced-motion";

/**
 * A real, precomputed run of one problem's solution on the same canvas the problems use. It plays
 * once when it scrolls into view; hovering a table lights up the clause in the SQL.
 */
export function LandingDemo({ sql, flow }: { sql: string; flow: Flow }) {
  const reduced = useReducedMotionPref();
  const canvas = useRef<FlowCanvasHandle>(null);
  const box = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState<Range | null>(null);
  const onHighlight = useCallback((r: Range | null) => setRange(r), []);
  const [a, b] = range && range[0] < range[1] ? range : [sql.length, sql.length];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        canvas.current?.replay();
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="card-chai flex flex-col gap-4 p-4 sm:p-5">
      <div className="min-w-0">
        <p className="text-ink-muted mb-2 text-xs">The query</p>
        <pre className="sql border-border overflow-x-auto rounded-lg border bg-[var(--editor-bg)] p-3 leading-relaxed whitespace-pre-wrap">
          {sql.slice(0, a)}
          <mark className="bg-highlight/20 text-foreground ring-highlight/50 rounded-sm ring-1">
            {sql.slice(a, b)}
          </mark>
          {sql.slice(b)}
        </pre>
        <p className="text-ink-muted mt-3 text-xs leading-relaxed">
          SQL runs clauses in a fixed order: FROM and JOIN, then WHERE, GROUP BY, HAVING, SELECT,
          ORDER BY and LIMIT. The canvas adds them one at a time, left to right. Hover a table to
          see its clause in the query.
        </p>
      </div>
      <div
        ref={box}
        className="border-border relative flex h-[440px] min-w-0 flex-col overflow-hidden rounded-lg border sm:h-[520px]"
      >
        <FlowCanvas
          ref={canvas}
          flow={flow}
          note={null}
          reducedMotion={reduced}
          onHighlight={onHighlight}
        />
      </div>
    </div>
  );
}
