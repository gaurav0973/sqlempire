"use client";
import { Card, Notice, Stat, fmtDay, pct } from "./admin-ui";
import { useAdminData } from "./use-admin-data";

interface Row {
  slug: string;
  title: string;
  submissions: number;
  passes: number;
  people: number;
}
interface Data {
  accounts: number | null;
  users: { saved: number; new7: number; active1: number; active7: number; active30: number };
  submissions: { total: number; last24h: number; last7d: number; pass7d: number };
  solves: number;
  tasksPassed: number;
  daily: { day: string; submissions: number; passes: number; newUsers: number }[];
  verdicts: { verdict: string; count: number }[];
  mostTried: Row[];
  hardest: Row[];
}

/** Bars for each day's submissions, with the passes drawn over them. */
function DailyChart({ daily }: { daily: Data["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.submissions));
  const w = 600;
  const h = 140;
  const bar = w / daily.length;
  const bw = Math.min(bar - 4, 14);
  const total = daily.reduce((n, d) => n + d.submissions, 0);
  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${w} ${h + 18}`}
        className="w-full"
        role="img"
        aria-label={`Submissions per day for the last ${daily.length} days: ${total} in all`}
      >
        {daily.map((d, i) => {
          const hs = (d.submissions / max) * h;
          const hp = (d.passes / max) * h;
          return (
            <g key={d.day}>
              <title>{`${fmtDay(d.day)}: ${d.submissions} submissions, ${d.passes} correct, ${d.newUsers} new`}</title>
              <rect
                x={i * bar + (bar - bw) / 2}
                y={h - hs}
                width={bw}
                height={Math.max(hs, d.submissions ? 1 : 0)}
                rx="2"
                fill="currentColor"
                opacity="0.25"
              />
              <rect
                x={i * bar + (bar - bw) / 2}
                y={h - hp}
                width={bw}
                height={Math.max(hp, d.passes ? 1 : 0)}
                rx="2"
                fill="var(--highlight)"
              />
            </g>
          );
        })}
        <line x1="0" x2={w} y1={h + 0.5} y2={h + 0.5} stroke="currentColor" opacity="0.2" />
        {[0, Math.floor(daily.length / 2), daily.length - 1].map((i) => (
          <text
            key={i}
            x={Math.min(Math.max(i * bar, 14), w - 24)}
            y={h + 14}
            fontSize="10"
            fill="currentColor"
            opacity="0.6"
            textAnchor="middle"
          >
            {fmtDay(daily[i]!.day)}
          </text>
        ))}
      </svg>
      <figcaption className="text-ink-muted flex gap-4 text-xs">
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
      </figcaption>
    </figure>
  );
}

function ProblemRows({ rows, empty }: { rows: Row[]; empty: string }) {
  if (!rows.length) return <Notice>{empty}</Notice>;
  return (
    <ol className="divide-border divide-y text-sm">
      {rows.map((r) => (
        <li key={r.slug} className="flex items-center gap-3 py-2">
          <span className="min-w-0 flex-1 truncate">{r.title}</span>
          <span className="text-ink-muted text-xs tabular-nums">{r.submissions} tries</span>
          <span className="w-12 text-right text-xs tabular-nums">
            {pct(r.passes, r.submissions)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function OverviewTab() {
  const { data, error, loading } = useAdminData<Data>("/api/admin/overview");
  if (error) return <Notice tone="error">Could not load the overview ({error}).</Notice>;
  if (loading || !data) return <Notice>Loading…</Notice>;
  const { users, submissions } = data;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Accounts" value={data.accounts ?? "n/a"} note="Everyone who signed up" />
        <Stat label="Learners with data" value={users.saved} note={`${users.new7} new this week`} />
        <Stat
          label="Active today"
          value={users.active1}
          note={`${users.active7} this week, ${users.active30} this month`}
        />
        <Stat
          label="Problems solved"
          value={data.solves}
          note={`${data.tasksPassed} lesson tasks passed`}
        />
        <Stat label="Submissions today" value={submissions.last24h} />
        <Stat label="Submissions this week" value={submissions.last7d} />
        <Stat label="Correct this week" value={pct(submissions.pass7d, submissions.last7d)} />
        <Stat label="Submissions, all time" value={submissions.total} />
      </div>
      <Card title="The last 30 days">
        <DailyChart daily={data.daily} />
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Most tried problems">
          <ProblemRows rows={data.mostTried} empty="No submissions yet." />
        </Card>
        <Card title="Hardest to get right (5 or more tries)">
          <ProblemRows rows={data.hardest} empty="Not enough submissions yet." />
        </Card>
      </div>
      <Card title="What happens to submissions (30 days)">
        {data.verdicts.length ? (
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {data.verdicts.map((v) => (
              <li key={v.verdict} className="flex items-baseline gap-2">
                <span>{v.verdict}</span>
                <span className="text-ink-muted tabular-nums">{v.count}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Notice>No submissions yet.</Notice>
        )}
      </Card>
    </div>
  );
}
