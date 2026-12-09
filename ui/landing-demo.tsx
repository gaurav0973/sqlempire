"use client";
import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import type { Range, Stage } from "@/visualizer/types";
import { useReducedMotionPref } from "./use-reduced-motion";

const Player = dynamic(() => import("@/visualizer/components/player").then((m) => m.Player), {
  ssr: false,
  loading: () => (
    <div className="bg-surface-2 h-72 animate-pulse rounded-lg" aria-label="Loading visualizer" />
  ),
});

/** A real, precomputed run of one problem's solution, with the active clause lit up in the SQL. */
export function LandingDemo({ sql, stages }: { sql: string; stages: Stage[] }) {
  const reduced = useReducedMotionPref();
  const [speed, setSpeed] = useState(1);
  const [range, setRange] = useState<Range | null>(null);
  const onStageChange = useCallback((s: Stage | null) => setRange(s?.range ?? null), []);
  const [a, b] = range && range[0] < range[1] ? range : [sql.length, sql.length];

  return (
    <div className="card-chai grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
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
          ORDER BY and LIMIT. The highlighted part is the step on the right.
        </p>
      </div>
      <div className="min-w-0">
        <Player
          stages={stages}
          speed={speed}
          onSpeedChange={setSpeed}
          reducedMotion={reduced}
          onStageChange={onStageChange}
        />
      </div>
    </div>
  );
}
