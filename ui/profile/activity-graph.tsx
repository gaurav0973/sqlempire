"use client";
import { useEffect, useRef } from "react";
import { heatmap, monthLabels, type Activity, type HeatCell } from "@/lib/streak";

/** Cell fill by level: the cream highlight in four strengths, never orange (see the ChaiUI rules). */
const LEVEL_CLASS: Record<HeatCell["level"], string> = {
  0: "bg-black/[0.06] dark:bg-white/[0.07]",
  1: "bg-highlight/25",
  2: "bg-highlight/50",
  3: "bg-highlight/75",
  4: "bg-highlight",
};

const WEEKDAYS = ["", "Mon", "", "Wed", "", "Fri", ""];

const describe = (c: HeatCell) =>
  `${c.total === 0 ? "No activity" : `${c.total} ${c.total === 1 ? "action" : "actions"}`} on ${new Date(
    `${c.day}T12:00:00`,
  ).toLocaleDateString("en", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;

/**
 * A year of activity, one square per day, a column per week (Sunday on top). Newer weeks are on the
 * right, and on a narrow screen the graph starts scrolled to them.
 */
export function ActivityGraph({
  activity,
  today,
  weeks = 53,
}: {
  activity: Activity;
  today: string;
  weeks?: number;
}) {
  const columns = heatmap(activity, today, weeks);
  const months = monthLabels(columns);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [today]);

  const total = columns.flat().reduce((n, c) => n + (c?.total ?? 0), 0);
  return (
    <figure>
      <div ref={scroller} className="overflow-x-auto pb-2">
        <div
          role="img"
          aria-label={`${total} actions in the last year. Each square is a day; darker means more.`}
          className="inline-grid min-w-max grid-cols-[auto_1fr] gap-x-2"
        >
          <span aria-hidden="true" />
          <div
            aria-hidden="true"
            className="text-ink-muted grid h-4 text-[10px]"
            style={{ gridTemplateColumns: `repeat(${weeks}, 12px)`, columnGap: 3 }}
          >
            {months.map((m, i) => (
              <span key={i} className="overflow-visible whitespace-nowrap">
                {m}
              </span>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="text-ink-muted grid text-[10px] leading-[12px]"
            style={{ gridTemplateRows: "repeat(7, 12px)", rowGap: 3 }}
          >
            {WEEKDAYS.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div
            className="grid grid-flow-col"
            style={{
              gridTemplateRows: "repeat(7, 12px)",
              gridAutoColumns: "12px",
              gap: 3,
            }}
          >
            {columns
              .flat()
              .map((cell, i) =>
                cell ? (
                  <span
                    key={cell.day}
                    title={describe(cell)}
                    data-day={cell.day}
                    data-level={cell.level}
                    className={`size-3 rounded-[3px] ${LEVEL_CLASS[cell.level]}`}
                  />
                ) : (
                  <span key={`future-${i}`} className="size-3" />
                ),
              )}
          </div>
        </div>
      </div>
      <figcaption className="text-ink-muted mt-2 flex items-center justify-end gap-1.5 text-[11px]">
        Less
        {([0, 1, 2, 3, 4] as const).map((l) => (
          <span key={l} aria-hidden="true" className={`size-3 rounded-[3px] ${LEVEL_CLASS[l]}`} />
        ))}
        More
      </figcaption>
    </figure>
  );
}
