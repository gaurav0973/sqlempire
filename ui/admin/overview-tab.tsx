"use client";
import { useRef, useState } from "react";
import { Button } from "../primitives";
import { Plus, Refresh } from "../icons";
import { useAdminGo } from "./admin-nav";
import { Card, Loading, Notice, Segmented, Stat, fmtDay, pct } from "./admin-ui";
import { useAdminData } from "./use-admin-data";

interface Row {
  slug: string;
  title: string;
  submissions: number;
  passes: number;
  people: number;
}
interface Day {
  day: string;
  submissions: number;
  passes: number;
  newUsers: number;
}
interface Data {
  accounts: number | null;
  users: { saved: number; new7: number; active1: number; active7: number; active30: number };
  submissions: { total: number; last24h: number; last7d: number; pass7d: number };
  solves: number;
  tasksPassed: number;
  daily: Day[];
  verdicts: { verdict: string; count: number }[];
  mostTried: Row[];
  hardest: Row[];
}

const sum = (d: Day[], k: "submissions" | "passes" | "newUsers") => d.reduce((n, x) => n + x[k], 0);

/** Bars for each day's submissions with the correct ones drawn over them. Hover or use the arrow keys to read a day. */
function DailyChart({ daily }: { daily: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...daily.map((d) => d.submissions));
  const w = 600;
  const h = 150;
  const bar = w / daily.length;
  const bw = Math.min(bar - 4, 16);
  const total = sum(daily, "submissions");
  const shown = at === null ? null : daily[at]!;

  const pick = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setAt(
      Math.min(
        daily.length - 1,
        Math.max(0, Math.floor(((clientX - r.left) / r.width) * daily.length)),
      ),
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={box}
        className="relative cursor-crosshair outline-none"
        tabIndex={0}
        role="img"
        aria-label={`Submissions per day for the last ${daily.length} days: ${total} in all. Use the left and right arrow keys to read each day.`}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setAt((i) => Math.max(0, (i ?? daily.length) - 1));
          else if (e.key === "ArrowRight") setAt((i) => Math.min(daily.length - 1, (i ?? -1) + 1));
          else if (e.key === "Escape") setAt(null);
          else return;
          e.preventDefault();
        }}
      >
        <svg viewBox={`0 0 ${w} ${h + 20}`} className="w-full">
          {[0.25, 0.5, 0.75].map((f) => (
            <line
              key={f}
              x1="0"
              x2={w}
              y1={h * f}
              y2={h * f}
              stroke="currentColor"
              opacity="0.07"
              strokeDasharray="3 5"
            />
          ))}
          {daily.map((d, i) => {
            const hs = (d.submissions / max) * h;
            const hp = (d.passes / max) * h;
            const x = i * bar + (bar - bw) / 2;
            const on = at === i;
            return (
              <g
                key={d.day}
                style={{ transition: "opacity 200ms" }}
                opacity={at === null || on ? 1 : 0.45}
              >
                {on ? (
                  <rect
                    x={i * bar}
                    y="0"
                    width={bar}
                    height={h}
                    fill="currentColor"
                    opacity="0.06"
                  />
                ) : null}
                <rect
                  x={x}
                  y={h - hs}
                  width={bw}
                  height={Math.max(hs, d.submissions ? 2 : 0)}
                  rx="2"
                  fill="currentColor"
                  opacity="0.28"
                />
                <rect
                  x={x}
                  y={h - hp}
                  width={bw}
                  height={Math.max(hp, d.passes ? 2 : 0)}
                  rx="2"
                  fill="var(--highlight)"
                />
              </g>
            );
          })}
          <line x1="0" x2={w} y1={h + 0.5} y2={h + 0.5} stroke="currentColor" opacity="0.2" />
          {[0, Math.floor((daily.length - 1) / 2), daily.length - 1].map((i) => (
            <text
              key={i}
              x={Math.min(Math.max(i * bar + bar / 2, 18), w - 22)}
              y={h + 15}
              fontSize="10"
              fill="currentColor"
              opacity="0.6"
              textAnchor="middle"
            >
              {fmtDay(daily[i]!.day)}
            </text>
          ))}
        </svg>
        {shown ? (
          <div
            role="status"
            className="card-chai bg-background/90 pointer-events-none absolute top-1 z-10 px-3 py-2 text-xs whitespace-nowrap"
            style={{
              left: `${Math.min(78, Math.max(0, ((at! + 0.5) / daily.length) * 100 - 10))}%`,
            }}
          >
            <p className="font-medium">{fmtDay(shown.day)}</p>
            <p className="text-ink-muted">{shown.submissions} submissions</p>
            <p className="highlight text-xs">{shown.passes} correct</p>
            <p className="text-ink-muted">
              {shown.newUsers} new {shown.newUsers === 1 ? "person" : "people"}
            </p>
          </div>
        ) : null}
      </div>
      <p className="text-ink-muted flex gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2 rounded-sm bg-current opacity-30" /> Submissions
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block size-2 rounded-sm"
            style={{ background: "var(--highlight)" }}
          />{" "}
          Correct
        </span>
      </p>
    </div>
  );
}

/** Problems with a bar for how often they get a correct answer. */
function ProblemRows({ rows, empty }: { rows: Row[]; empty: string }) {
  if (!rows.length) return <Notice>{empty}</Notice>;
  return (
    <ol className="flex flex-col gap-1">
      {rows.map((r) => {
        const rate = r.submissions ? r.passes / r.submissions : 0;
        return (
          <li
            key={r.slug}
            className="group -mx-2 flex flex-col gap-1.5 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate">{r.title}</span>
              <span className="text-ink-muted text-xs tabular-nums">{r.submissions} tries</span>
              <span className="w-10 text-right text-xs tabular-nums">
                {pct(r.passes, r.submissions)}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{ width: `${Math.round(rate * 100)}%`, background: "var(--highlight)" }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** One stacked bar for what happened to submissions, with a legend that lights up the segment. */
function Verdicts({ rows }: { rows: Data["verdicts"] }) {
  const [on, setOn] = useState<string | null>(null);
  const total = rows.reduce((n, r) => n + r.count, 0);
  if (!total) return <Notice>No submissions yet.</Notice>;
  const shade = (i: number) =>
    `color-mix(in srgb, var(--highlight) ${Math.max(18, 100 - i * 22)}%, transparent)`;
  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex h-3 overflow-hidden rounded-full"
        role="img"
        aria-label="Share of each verdict"
      >
        {rows.map((r, i) => (
          <div
            key={r.verdict}
            onMouseEnter={() => setOn(r.verdict)}
            onMouseLeave={() => setOn(null)}
            style={{
              width: `${(r.count / total) * 100}%`,
              background: shade(i),
              opacity: on && on !== r.verdict ? 0.35 : 1,
            }}
            className="transition-opacity duration-200"
            title={`${r.verdict}: ${r.count}`}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {rows.map((r, i) => (
          <li
            key={r.verdict}
            onMouseEnter={() => setOn(r.verdict)}
            onMouseLeave={() => setOn(null)}
            className={`flex cursor-default items-center gap-2 transition-opacity ${on && on !== r.verdict ? "opacity-40" : ""}`}
          >
            <span className="inline-block size-2 rounded-full" style={{ background: shade(i) }} />
            {r.verdict}
            <span className="text-ink-muted tabular-nums">{r.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OverviewTab() {
  const go = useAdminGo();
  const { data, error, loading, reload } = useAdminData<Data>("/api/admin/overview");
  const [range, setRange] = useState<"7" | "14" | "30">("30");

  if (error) return <Notice tone="error">Could not load the overview ({error}).</Notice>;
  if (loading || !data) return <Loading rows={4} />;
  const { users, submissions, daily } = data;
  const last7 = daily.slice(-7);
  const prev7 = daily.slice(-14, -7);
  const chart = daily.slice(-Number(range));
  const trend = daily.slice(-14).map((d) => d.submissions);
  const tmax = Math.max(1, ...trend);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-muted text-sm">
          <span className="highlight">{users.active1}</span>{" "}
          {users.active1 === 1 ? "person was" : "people were"} active today.
        </p>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="solid" onClick={() => go("questions")} className="gap-1.5">
            <Plus size={14} /> Add a question
          </Button>
          <Button size="sm" variant="outline" onClick={reload} aria-label="Refresh the numbers">
            <Refresh size={14} /> Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Accounts"
          value={data.accounts ?? 0}
          note="Everyone who signed up"
          onClick={() => go("users")}
        />
        <Stat
          label="Learners with data"
          value={users.saved}
          delta={{ value: sum(last7, "newUsers") - sum(prev7, "newUsers"), of: "new vs last week" }}
          onClick={() => go("users")}
        />
        <Stat
          label="Submissions this week"
          value={submissions.last7d}
          delta={{
            value: sum(last7, "submissions") - sum(prev7, "submissions"),
            of: "vs last week",
          }}
          onClick={() => go("submissions")}
        >
          <svg viewBox="0 0 70 18" className="mt-1 h-4 w-full" aria-hidden="true">
            {trend.map((v, i) => (
              <rect
                key={i}
                x={i * 5}
                y={18 - (v / tmax) * 16}
                width="3.2"
                height={Math.max((v / tmax) * 16, v ? 1.5 : 0.8)}
                rx="1"
                fill="currentColor"
                opacity={i >= 7 ? 0.7 : 0.3}
              />
            ))}
          </svg>
        </Stat>
        <Stat
          label="Correct this week"
          value={pct(submissions.pass7d, submissions.last7d)}
          note={`${data.solves} problems solved, ${data.tasksPassed} lesson tasks passed`}
          onClick={() => go("content")}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active today" value={users.active1} />
        <Stat label="Active this week" value={users.active7} />
        <Stat label="Active this month" value={users.active30} />
        <Stat label="Submissions, all time" value={submissions.total} />
      </div>

      <Card
        title="Submissions per day"
        action={
          <Segmented
            label="Time range"
            value={range}
            onChange={setRange}
            options={[
              { id: "7", label: "7 days" },
              { id: "14", label: "14 days" },
              { id: "30", label: "30 days" },
            ]}
          />
        }
      >
        <DailyChart daily={chart} />
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Most tried problems">
          <ProblemRows rows={data.mostTried} empty="No submissions yet." />
        </Card>
        <Card
          title="Hardest to get right"
          action={<span className="text-ink-muted text-xs">5 or more tries</span>}
        >
          <ProblemRows rows={data.hardest} empty="Not enough submissions yet." />
        </Card>
      </div>
      <Card
        title="What happens to submissions"
        action={<span className="text-ink-muted text-xs">last 30 days</span>}
      >
        <Verdicts rows={data.verdicts} />
      </Card>
    </div>
  );
}
