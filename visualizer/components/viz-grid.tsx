"use client";
import { forwardRef, useEffect, useMemo, useState, type ReactNode } from "react";
import { animate, AnimatePresence, motion } from "framer-motion";
import type { SqlValue } from "@/engine/types";
import { Cell, formatValue } from "@/ui/cell";

/** Max rows animated in the visualizer; beyond this a "showing first N" note is displayed. */
export const VIZ_DISPLAY_ROWS = 30;

export type RowState = "normal" | "kept" | "dropped" | "removed" | "new" | "null-match" | "dim";

export interface GridRow {
  key: string;
  values: SqlValue[];
  state?: RowState;
  /** Bucket / partition colour index. */
  color?: number;
  /** Small label shown at the end of the row (e.g. "duplicate", "✓"). */
  tag?: ReactNode;
  /** Header inserted above this row (group buckets). */
  header?: ReactNode;
  /** Columns animated as counting numbers. */
  countUp?: boolean;
}

export const bucketBg = (c: number) => `var(--b${c % 8})`;
export const bucketEdge = (c: number) => `var(--b${c % 8}e)`;

export function useColumnTemplate(columns: string[], rows: SqlValue[][]): string {
  return useMemo(() => {
    const widths = columns.map((c, j) => {
      let len = c.length;
      for (const r of rows.slice(0, VIZ_DISPLAY_ROWS)) len = Math.max(len, formatValue(r[j] ?? null).length);
      return Math.min(16, Math.max(3.5, len * 0.62 + 1.4));
    });
    return `2rem ${widths.map((w) => `${w.toFixed(2)}rem`).join(" ")} minmax(2.5rem, auto)`;
  }, [columns, rows]);
}

export function AnimatedNumber({ value, instant, duration = 0.9 }: { value: number; instant: boolean; duration?: number }) {
  const [shown, setShown] = useState(instant ? value : 0);
  useEffect(() => {
    if (instant) {
      setShown(value);
      return;
    }
    const c = animate(0, value, { duration, ease: "easeOut", onUpdate: (v) => setShown(v) });
    return () => c.stop();
  }, [value, instant, duration]);
  const decimals = Number.isInteger(value) ? 0 : Math.min(4, (String(value).split(".")[1] ?? "").length);
  return <span className="tabular-nums">{shown.toFixed(decimals)}</span>;
}

const stateClass: Record<RowState, string> = {
  normal: "",
  kept: "bg-success-soft",
  dropped: "bg-danger-soft text-ink-muted line-through decoration-danger/60",
  removed: "",
  new: "bg-gold-soft",
  "null-match": "bg-info-soft",
  dim: "opacity-45",
};

interface VizGridProps {
  columns: string[];
  rows: GridRow[];
  totalRows?: number;
  truncated?: boolean;
  label: string;
  instant: boolean;
  /** Highlight (gold) or dim column indexes. */
  highlightColumns?: number[];
  dimColumns?: number[];
  newColumns?: number[];
  countUpColumns?: number[];
  /** Enable layout (reorder) animation. */
  layout?: boolean;
  stagger?: boolean;
  rowRef?: (key: string, el: HTMLDivElement | null) => void;
  className?: string;
  dense?: boolean;
}

export const VizGrid = forwardRef<HTMLDivElement, VizGridProps>(function VizGrid(
  {
    columns,
    rows,
    totalRows,
    truncated,
    label,
    instant,
    highlightColumns = [],
    dimColumns = [],
    newColumns = [],
    countUpColumns = [],
    layout = false,
    stagger = false,
    rowRef,
    className = "",
    dense = false,
  },
  ref,
) {
  const shown = rows.slice(0, VIZ_DISPLAY_ROWS);
  const template = useColumnTemplate(columns, shown.map((r) => r.values));
  const total = totalRows ?? rows.length;
  const hl = new Set(highlightColumns);
  const dim = new Set(dimColumns);
  const neu = new Set(newColumns);
  const cu = new Set(countUpColumns);
  const t = instant ? { duration: 0 } : { type: "spring" as const, stiffness: 380, damping: 34 };
  const h = dense ? "min-h-7" : "min-h-8";
  const visibleRows = shown.filter((r) => r.state !== "removed");

  return (
    <div ref={ref} className={`min-w-0 ${className}`}>
      <div className="max-w-full overflow-x-auto rounded-lg border border-line bg-surface">
        <div role="table" aria-label={label} aria-rowcount={total + 1} className="w-max min-w-full text-[12.5px]">
          <div role="row" className="sticky top-0 z-10 grid border-b border-line bg-surface-2" style={{ gridTemplateColumns: template }}>
            <span role="columnheader" className="px-1.5 py-1.5 text-right text-[10px] text-ink-muted">
              #
            </span>
            {columns.map((c, j) => (
              <span
                key={j}
                role="columnheader"
                title={c}
                className={`truncate px-2 py-1.5 font-mono text-[11.5px] font-semibold transition-colors ${hl.has(j) ? "bg-gold-soft text-gold-ink" : ""} ${neu.has(j) ? "bg-gold-soft text-gold-ink" : ""} ${dim.has(j) ? "opacity-40" : ""}`}
              >
                {c}
              </span>
            ))}
            <span aria-hidden="true" />
          </div>
          <AnimatePresence initial={false}>
            {visibleRows.map((r, i) => (
              <motion.div key={`${r.key}-wrap`} layout={layout && !instant ? "position" : false} transition={t} exit={instant ? undefined : { opacity: 0, x: 48, height: 0, transition: { duration: 0.35 } }}>
                {r.header ? (
                  <motion.div initial={instant ? false : { opacity: 0 }} animate={{ opacity: 1 }} className="border-t border-line px-2 pt-2 pb-1 text-[11px] font-semibold text-ink-muted">
                    {r.header}
                  </motion.div>
                ) : null}
                <motion.div
                  role="row"
                  ref={(el) => rowRef?.(r.key, el)}
                  initial={stagger && !instant ? { opacity: 0, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={stagger && !instant ? { delay: Math.min(i, 20) * 0.035, duration: 0.25 } : t}
                  className={`grid items-center border-b border-line/50 transition-colors duration-300 ${h} ${stateClass[r.state ?? "normal"]}`}
                  style={{
                    gridTemplateColumns: template,
                    boxShadow: r.color !== undefined ? `inset 4px 0 0 ${bucketEdge(r.color)}` : undefined,
                    background: r.color !== undefined && (r.state ?? "normal") === "normal" ? bucketBg(r.color) : undefined,
                  }}
                >
                  <span role="cell" className="px-1.5 text-right text-[10px] text-ink-muted tabular-nums">
                    {i + 1}
                  </span>
                  {r.values.map((v, j) => (
                    <span key={j} role="cell" className={`truncate px-2 font-mono ${dim.has(j) ? "opacity-40" : ""}`} title={v === null ? "NULL" : String(v)}>
                      {cu.has(j) && typeof v === "number" ? <AnimatedNumber value={v} instant={instant} /> : <Cell value={v} />}
                    </span>
                  ))}
                  <span role="cell" className="pr-2 text-right text-[10.5px] font-semibold whitespace-nowrap">
                    {r.tag}
                  </span>
                </motion.div>
              </motion.div>
            ))}
          </AnimatePresence>
          {visibleRows.length === 0 ? <p className="px-3 py-4 text-center text-xs text-ink-muted">No rows</p> : null}
        </div>
      </div>
      {total > VIZ_DISPLAY_ROWS || truncated ? (
        <p className="mt-1 text-[11px] text-ink-muted">
          Showing the first {Math.min(VIZ_DISPLAY_ROWS, rows.length)} of {total.toLocaleString()}
          {truncated ? "+" : ""} rows
        </p>
      ) : null}
    </div>
  );
});
