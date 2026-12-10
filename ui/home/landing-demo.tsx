"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Flow } from "@/visualizer/flow";
import type { Range } from "@/visualizer/types";
import { FlowCanvas, type FlowCanvasHandle } from "../canvas/flow-canvas";
import { useReducedMotionPref } from "../use-reduced-motion";
import { ArrowUpRight } from "../icons";

/**
 * A real, precomputed run of one problem's solution, framed like the workspace: the query beside the
 * canvas. It plays once when it scrolls into view; hovering a table lights up the clause in the SQL.
 */
export function LandingDemo({
  sql,
  flow,
  title,
  href,
}: {
  sql: string;
  flow: Flow;
  /** Shown in the window bar. */
  title: string;
  href?: string;
}) {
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
    <div className="card-chai overflow-hidden" data-testid="landing-demo">
      <div className="border-border flex items-center gap-3 border-b px-4 py-2.5">
        <span aria-hidden className="flex gap-1.5">
          <span className="bg-surface-3 size-2.5 rounded-full" />
          <span className="bg-surface-3 size-2.5 rounded-full" />
          <span className="bg-surface-3 size-2.5 rounded-full" />
        </span>
        <p className="text-ink-muted min-w-0 flex-1 truncate text-xs">{title}</p>
        {href ? (
          <Link
            href={href}
            className="text-ink-muted hover:text-brand inline-flex shrink-0 items-center gap-0.5 text-xs transition-colors"
          >
            Open it <ArrowUpRight size={12} />
          </Link>
        ) : null}
      </div>
      <div className="grid lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div className="border-border min-w-0 border-b p-4 lg:border-r lg:border-b-0">
          <p className="text-ink-muted mb-2 text-xs">Query</p>
          <pre className="sql border-border overflow-x-auto rounded-lg border bg-[var(--editor-bg)] p-3 leading-relaxed whitespace-pre-wrap">
            {sql.slice(0, a)}
            <mark className="bg-highlight/20 text-foreground ring-highlight/50 rounded-sm ring-1">
              {sql.slice(a, b)}
            </mark>
            {sql.slice(b)}
          </pre>
          <p className="text-ink-muted mt-3 text-xs">Hover a table to light up its clause.</p>
        </div>
        <div
          ref={box}
          className="relative flex h-[420px] min-w-0 flex-col overflow-hidden sm:h-[500px]"
        >
          <FlowCanvas
            ref={canvas}
            flow={flow}
            note={null}
            reducedMotion={reduced}
            onHighlight={onHighlight}
            scrollZoom={false}
          />
        </div>
      </div>
    </div>
  );
}
