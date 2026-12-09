"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { formatValue } from "@/ui/cell";
import type {
  FilterStage,
  GroupStage,
  JoinStage,
  OrderStage,
  SelectStage,
  Stage,
  TableStage,
} from "../types";
import { bucketEdge, VIZ_DISPLAY_ROWS, VizGrid, type GridRow } from "./viz-grid";

export interface StageViewProps {
  stage: Stage;
  /** Animation speed multiplier. */
  speed: number;
  /** Reduced motion: jump to the final phase without animating. */
  instant: boolean;
}

/** Drives a stage through its phases (0 → n-1). Reduced motion jumps straight to the end. */
function usePhases(count: number, speed: number, instant: boolean, base = 900): number {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (instant) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let p = 1; p < count; p++) timers.push(setTimeout(() => setPhase(p), (base * p) / speed));
    return () => timers.forEach(clearTimeout);
  }, [count, speed, instant, base]);
  return instant ? count - 1 : phase;
}

const rowsOf = (values: (string | number | null)[][], prefix = "r"): GridRow[] =>
  values.map((v, i) => ({ key: `${prefix}${i}`, values: v }));

function Caption({ children }: { children: ReactNode }) {
  return <p className="text-ink-muted mb-1.5 text-xs font-medium">{children}</p>;
}

// ---------------------------------------------------------------------------------------------

function TableView({ stage, instant }: { stage: TableStage; instant: boolean }) {
  if (stage.kind === "subquery" && stage.table.columns.length === 0)
    return (
      <p className="border-line-strong text-ink-muted rounded-lg border border-dashed p-4 text-sm">
        This inner query runs once per row, so its effect shows in the next step.
      </p>
    );
  const title =
    stage.title ??
    (stage.kind === "source"
      ? `Table ${stage.name ?? ""}`
      : stage.kind === "cte"
        ? `WITH ${stage.name}`
        : stage.kind === "subquery"
          ? "Inner query result"
          : "Final result");
  const rows = rowsOf(stage.table.rows).map((r, i) =>
    stage.bands ? { ...r, color: stage.bands[i] } : r,
  );
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Caption>{title}</Caption>
        {stage.bands ? (
          <p className="text-ink-muted flex flex-wrap gap-3 text-xs">
            {[...new Set(stage.bands)].map((b) => (
              <span key={b} className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: bucketEdge(b) }} />
                Part {b + 1}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <VizGrid
        label={title}
        columns={stage.table.columns}
        rows={rows}
        truncated={stage.table.truncated}
        instant={instant}
        stagger
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function JoinView({
  stage,
  speed,
  instant,
}: {
  stage: JoinStage;
  speed: number;
  instant: boolean;
}) {
  const phase = usePhases(3, speed, instant, 1000);
  const box = useRef<HTMLDivElement>(null);
  const rowEls = useRef(new Map<string, HTMLDivElement>());
  const [lines, setLines] = useState<{ d: string; color: number; key: string }[]>([]);
  const [wide, setWide] = useState(true);
  const leftMatches = new Map<number, number>(); // left row -> colour
  stage.pairs.forEach(([l], i) => {
    if (l !== null && !leftMatches.has(l)) leftMatches.set(l, leftMatches.size);
    void i;
  });
  const rightColour = new Map<number, number>();
  stage.pairs.forEach(([l, r]) => {
    if (l !== null && r !== null && !rightColour.has(r)) rightColour.set(r, leftMatches.get(l)!);
  });
  const isLeft = /LEFT|FULL/.test(stage.joinType);
  const unmatchedL = new Set(stage.unmatchedLeft);

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const w = el.getBoundingClientRect().width >= 560;
    setWide(w);
    if (!w) return setLines([]);
    const base = el.getBoundingClientRect();
    const seen = new Set<string>();
    const out: { d: string; color: number; key: string }[] = [];
    for (const [l, r] of stage.pairs) {
      if (l === null || r === null || l >= VIZ_DISPLAY_ROWS || r >= VIZ_DISPLAY_ROWS) continue;
      const k = `${l}-${r}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const a = rowEls.current.get(`L${l}`)?.getBoundingClientRect();
      const b = rowEls.current.get(`R${r}`)?.getBoundingClientRect();
      if (!a || !b) continue;
      const x1 = a.right - base.left;
      const y1 = a.top + a.height / 2 - base.top;
      const x2 = b.left - base.left;
      const y2 = b.top + b.height / 2 - base.top;
      const mx = (x1 + x2) / 2;
      out.push({
        d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`,
        color: leftMatches.get(l) ?? 0,
        key: k,
      });
      if (out.length > 60) break;
    }
    setLines(out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [measure]);

  const leftRows: GridRow[] = stage.left.rows.map((v, i) => ({
    key: `L${i}`,
    values: v,
    color: phase >= 1 && leftMatches.has(i) && !unmatchedL.has(i) ? leftMatches.get(i) : undefined,
    state: phase >= 1 && unmatchedL.has(i) ? (isLeft ? "null-match" : "dropped") : "normal",
    tag:
      phase >= 1 && unmatchedL.has(i) ? (
        isLeft ? (
          <span className="text-info">no match, NULLs</span>
        ) : (
          <span className="text-danger">no match</span>
        )
      ) : null,
  }));
  const rightRows: GridRow[] = stage.right.rows.map((v, i) => ({
    key: `R${i}`,
    values: v,
    color: phase >= 1 && rightColour.has(i) ? rightColour.get(i) : undefined,
    state: phase >= 1 && !rightColour.has(i) ? "dim" : "normal",
  }));
  const outRows: GridRow[] = stage.output.rows.map((v, i) => {
    const [l, r] = stage.pairs[i] ?? [null, null];
    return {
      key: `O${i}`,
      values: v,
      color: l !== null ? leftMatches.get(l) : undefined,
      state: r === null ? "null-match" : "normal",
    };
  });
  const setRef = (k: string, el: HTMLDivElement | null) => {
    if (el) rowEls.current.set(k, el);
    else rowEls.current.delete(k);
  };

  return (
    <div className="flex flex-col gap-4">
      <div ref={box} className="relative grid gap-4 sm:grid-cols-2 sm:gap-10">
        <div className="min-w-0">
          <Caption>Left: {stage.leftLabel}</Caption>
          <VizGrid
            label={`Left input: ${stage.leftLabel}`}
            columns={stage.left.columns}
            rows={leftRows}
            truncated={stage.left.truncated}
            instant={instant}
            rowRef={setRef}
            dense
          />
        </div>
        <div className="min-w-0">
          <Caption>Right: {stage.rightLabel}</Caption>
          <VizGrid
            label={`Right input: ${stage.rightLabel}`}
            columns={stage.right.columns}
            rows={rightRows}
            truncated={stage.right.truncated}
            instant={instant}
            rowRef={setRef}
            dense
          />
        </div>
        {wide && phase >= 1 ? (
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            {lines.map((ln, i) => (
              <motion.path
                key={ln.key}
                d={ln.d}
                fill="none"
                stroke={bucketEdge(ln.color)}
                strokeWidth={1.75}
                initial={instant ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.9 }}
                transition={{
                  duration: instant ? 0 : 0.5 / speed,
                  delay: instant ? 0 : Math.min(i, 20) * 0.03,
                }}
              />
            ))}
          </svg>
        ) : null}
      </div>
      {stage.condition ? (
        <p className="text-ink-muted text-xs">
          Match rule: <code className="sql bg-surface-2 rounded px-1">{stage.condition}</code>
        </p>
      ) : null}
      {phase >= 2 ? (
        <motion.div initial={instant ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <Caption>Joined rows ({stage.output.rows.length})</Caption>
          <VizGrid
            label="Joined rows"
            columns={stage.output.columns}
            rows={outRows}
            truncated={stage.output.truncated}
            instant={instant}
            stagger
          />
        </motion.div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function FilterView({
  stage,
  speed,
  instant,
}: {
  stage: FilterStage;
  speed: number;
  instant: boolean;
}) {
  const phase = usePhases(3, speed, instant, 1000);
  const isLimit = stage.kind === "limit";
  const isDistinct = stage.kind === "distinct";
  const unit = stage.kind === "having" ? "groups" : "rows";
  const rows: GridRow[] = stage.input.rows.map((v, i) => {
    const kept = stage.kept[i] ?? false;
    let state: GridRow["state"] = "normal";
    if (phase === 1) state = kept ? "kept" : "dropped";
    if (phase >= 2) state = kept ? "normal" : "removed";
    let tag: ReactNode = null;
    if (phase === 1)
      tag = kept ? (
        <span className="text-success">✓ kept</span>
      ) : (
        <span className="text-danger">
          {isDistinct ? "duplicate" : isLimit ? "cut" : "✗ removed"}
        </span>
      );
    return { key: `f${i}`, values: v, state, tag };
  });
  const firstCut = isLimit
    ? stage.kept.findIndex((k, i) => !k && stage.kept.slice(0, i).some(Boolean))
    : -1;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Caption>{phase >= 2 ? `After ${stage.clause}` : `Before ${stage.clause}`}</Caption>
        <p className="text-xs font-semibold" aria-live="polite">
          <span className="text-success">{stage.keptCount} kept</span>
          <span className="text-ink-muted"> · </span>
          <span className="text-danger">
            {stage.totalCount - stage.keptCount} {isDistinct ? "duplicates" : "removed"}
          </span>
          <span className="text-ink-muted">
            {" "}
            of {stage.totalCount} {unit}
          </span>
        </p>
      </div>
      {stage.condition && !isLimit ? (
        <p className="text-ink-muted text-xs">
          Condition: <code className="sql bg-surface-2 rounded px-1">{stage.condition}</code>
        </p>
      ) : null}
      <VizGrid
        label={`${stage.clause} step`}
        columns={stage.input.columns}
        rows={rows}
        truncated={stage.input.truncated}
        instant={instant}
        layout
      />
      {isLimit && phase === 1 && firstCut > 0 && firstCut < VIZ_DISPLAY_ROWS ? (
        <p className="text-danger text-xs font-semibold">
          Rows after #{firstCut} are cut off by LIMIT.
        </p>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function bucketLabel(
  stage: { keyLabels?: string[] },
  key: (string | number | null)[],
  size: number,
  implicit = false,
) {
  if (implicit || key.length === 0) return `All rows · ${size} ${size === 1 ? "row" : "rows"}`;
  const parts = key.map((k, i) => `${stage.keyLabels?.[i] ?? "key"} = ${formatValue(k)}`);
  return `${parts.join(", ")} · ${size} ${size === 1 ? "row" : "rows"}`;
}

function GroupView({
  stage,
  speed,
  instant,
}: {
  stage: GroupStage;
  speed: number;
  instant: boolean;
}) {
  const phase = usePhases(3, speed, instant, 1100);
  const order = stage.input.rows.map((_, i) => i);
  if (phase >= 1) order.sort((a, b) => stage.rowBucket[a]! - stage.rowBucket[b]! || a - b);
  const firstOfBucket = new Set<number>();
  if (phase >= 2) {
    const seen = new Set<number>();
    for (const i of order) {
      const b = stage.rowBucket[i]!;
      if (!seen.has(b)) {
        seen.add(b);
        firstOfBucket.add(i);
      }
    }
  }
  const rows: GridRow[] = order.map((i) => {
    const b = stage.rowBucket[i]!;
    return {
      key: `g${i}`,
      values: stage.input.rows[i]!,
      color: b,
      header: firstOfBucket.has(i) ? (
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: bucketEdge(b) }} />
          {bucketLabel(stage, stage.buckets[b]!.key, stage.buckets[b]!.size, stage.implicit)}
        </span>
      ) : undefined,
    };
  });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Caption>
          {phase === 0
            ? "Rows coloured by group"
            : phase === 1
              ? "Gathering rows into groups"
              : `${stage.buckets.length} groups`}
        </Caption>
        {stage.keyLabels.length ? (
          <p className="text-ink-muted text-xs">
            Grouping key:{" "}
            <code className="sql bg-surface-2 rounded px-1">{stage.keyLabels.join(", ")}</code>
          </p>
        ) : null}
      </div>
      <VizGrid
        label="Rows grouped into buckets"
        columns={stage.input.columns}
        rows={rows}
        truncated={stage.input.truncated}
        instant={instant}
        layout
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function SelectView({
  stage,
  speed,
  instant,
}: {
  stage: SelectStage;
  speed: number;
  instant: boolean;
}) {
  const phase = usePhases(2, speed, instant, 1100);
  if (stage.grouped) {
    const buckets = stage.buckets ?? [];
    const outRows: GridRow[] = stage.output.rows.map((v, i) => ({
      key: `o${i}`,
      values: v,
      color: stage.rowSource[i]! >= 0 ? stage.rowSource[i] : undefined,
    }));
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5" aria-label="Groups">
          {buckets.slice(0, 24).map((b, i) => (
            <motion.span
              key={i}
              className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium"
              style={{ borderColor: bucketEdge(i) }}
              animate={phase >= 1 && !instant ? { scale: [1, 0.85, 1] } : {}}
              transition={{ duration: 0.4, delay: i * 0.05 }}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: bucketEdge(i) }} />
              {b.key.length ? b.key.map(formatValue).join(", ") : "all rows"} ({b.size})
            </motion.span>
          ))}
        </div>
        {phase >= 1 ? (
          <motion.div
            initial={instant ? false : { opacity: 0, scaleY: 0.6 }}
            animate={{ opacity: 1, scaleY: 1 }}
            style={{ originY: 0 }}
          >
            <Caption>One row per group</Caption>
            <VizGrid
              label="SELECT output, one row per group"
              columns={stage.output.columns}
              rows={outRows}
              truncated={stage.output.truncated}
              instant={instant}
              newColumns={stage.aggregateColumns}
              countUpColumns={stage.aggregateColumns}
              stagger
            />
          </motion.div>
        ) : (
          <p className="text-ink-muted text-xs">
            Each group is about to collapse into a single row.
          </p>
        )}
      </div>
    );
  }
  const unused = stage.input.columns
    .map((_, j) => j)
    .filter((j) => !stage.usedInputColumns.includes(j));
  const outRows: GridRow[] = stage.output.rows.map((v, i) => ({
    key: `o${i}`,
    values: v,
    color: stage.partitions ? stage.partitions[i] : undefined,
  }));
  const hasInput = stage.input.columns.length > 0;
  return (
    <div className="flex flex-col gap-3">
      {hasInput && phase === 0 ? (
        <div>
          <Caption>Input rows (highlighted columns are used by SELECT)</Caption>
          <VizGrid
            label="Rows before SELECT"
            columns={stage.input.columns}
            rows={rowsOf(stage.input.rows, "i")}
            truncated={stage.input.truncated}
            instant={instant}
            highlightColumns={stage.usedInputColumns}
            dimColumns={unused}
            dense
          />
        </div>
      ) : null}
      {phase >= 1 || !hasInput ? (
        <motion.div
          initial={instant ? false : { opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <Caption>
            {stage.partitions ? "Output (colours show window partitions)" : "Output columns"}
          </Caption>
          <VizGrid
            label="SELECT output"
            columns={stage.output.columns}
            rows={outRows}
            truncated={stage.output.truncated}
            instant={instant}
            newColumns={[...stage.windowColumns, ...stage.aggregateColumns]}
            countUpColumns={stage.windowColumns}
            stagger
          />
        </motion.div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function OrderView({
  stage,
  speed,
  instant,
}: {
  stage: OrderStage;
  speed: number;
  instant: boolean;
}) {
  const phase = usePhases(2, speed, instant, 900);
  const rows: GridRow[] =
    phase === 0
      ? stage.input.rows.map((v, i) => ({ key: `k${i}`, values: v }))
      : stage.output.rows.map((v, i) => ({
          key: `k${stage.perm[i]}`,
          values: v,
          state: stage.perm[i] !== i ? "new" : "normal",
        }));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Caption>{phase === 0 ? "Before sorting" : "Sorted"}</Caption>
        <p className="text-ink-muted text-xs">
          Sort by: <code className="sql bg-surface-2 rounded px-1">{stage.terms}</code>
        </p>
      </div>
      <VizGrid
        label="ORDER BY step"
        columns={stage.input.columns}
        rows={rows}
        truncated={stage.input.truncated}
        instant={instant}
        layout
      />
    </div>
  );
}

export function StageView({ stage, speed, instant }: StageViewProps) {
  switch (stage.kind) {
    case "join":
      return <JoinView stage={stage} speed={speed} instant={instant} />;
    case "where":
    case "having":
    case "distinct":
    case "limit":
      return <FilterView stage={stage} speed={speed} instant={instant} />;
    case "group":
      return <GroupView stage={stage} speed={speed} instant={instant} />;
    case "select":
      return <SelectView stage={stage} speed={speed} instant={instant} />;
    case "order":
      return <OrderView stage={stage} speed={speed} instant={instant} />;
    default:
      return <TableView stage={stage} instant={instant} />;
  }
}
