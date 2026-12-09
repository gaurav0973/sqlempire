"use client";
import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { SqlValue } from "@/engine/types";
import { Cell } from "./cell";

const ROW_H = 34;

/**
 * Virtualized result grid: renders only visible rows, so 1,000-row results stay smooth.
 * Uses ARIA grid semantics via a real <table> for screen readers.
 */
export function ResultTable({
  columns,
  rows,
  truncated,
  caption,
  maxHeight = 420,
  rowClass,
  testId,
}: {
  columns: string[];
  rows: SqlValue[][];
  truncated?: boolean;
  caption?: string;
  maxHeight?: number;
  rowClass?: (i: number) => string;
  testId?: string;
}) {
  const parent = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: rows.length, getScrollElement: () => parent.current, estimateSize: () => ROW_H, overscan: 12 });
  const items = v.getVirtualItems();
  const padTop = items.length ? items[0]!.start : 0;
  const padBottom = items.length ? v.getTotalSize() - items[items.length - 1]!.end : 0;

  return (
    <div className="flex min-h-0 flex-col gap-1.5" data-testid={testId}>
      <div ref={parent} className="overflow-auto rounded-lg border border-line bg-surface" style={{ maxHeight }} tabIndex={0} role="region" aria-label={caption ?? "Query result"}>
        <table className="w-max min-w-full border-collapse text-left text-[13px]">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="sticky top-0 z-10 bg-surface-2">
            <tr>
              <th scope="col" className="w-10 border-b border-line px-2 py-2 text-right text-[11px] font-medium text-ink-muted">#</th>
              {columns.map((c, i) => (
                <th key={i} scope="col" className="border-b border-line px-3 py-2 font-mono text-xs font-semibold whitespace-nowrap text-ink">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {padTop > 0 ? <tr style={{ height: padTop }} aria-hidden="true" /> : null}
            {items.map((it) => {
              const r = rows[it.index]!;
              return (
                <tr key={it.key} style={{ height: ROW_H }} className={`border-b border-line/60 last:border-0 odd:bg-surface even:bg-bg/40 ${rowClass?.(it.index) ?? ""}`}>
                  <td className="px-2 text-right text-[11px] text-ink-muted tabular-nums">{it.index + 1}</td>
                  {r.map((val, j) => (
                    <td key={j} className="max-w-[28ch] truncate px-3 font-mono text-[12.5px]">
                      <Cell value={val} />
                    </td>
                  ))}
                </tr>
              );
            })}
            {padBottom > 0 ? <tr style={{ height: padBottom }} aria-hidden="true" /> : null}
          </tbody>
        </table>
        {rows.length === 0 ? <p className="px-3 py-6 text-center text-sm text-ink-muted">No rows returned.</p> : null}
      </div>
      <p className="text-xs text-ink-muted" aria-live="polite">
        {rows.length.toLocaleString()} {rows.length === 1 ? "row" : "rows"}
        {truncated ? ` — showing the first ${rows.length.toLocaleString()} (output is capped)` : ""}
      </p>
    </div>
  );
}
