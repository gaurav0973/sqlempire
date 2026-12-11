"use client";
import { useMemo, useState } from "react";
import { Card, Notice, Stat, TD, TH, pct } from "./admin-ui";
import { useAdminData } from "./use-admin-data";

interface Data {
  counts: { problems: number; lessons: number; tasks: number; theory: number; catches: number };
  problems: {
    slug: string;
    id: number;
    title: string;
    difficulty: string;
    section: string;
    stats: {
      submissions: number;
      passes: number;
      people: number;
      solvers: number;
      avgAttempts: number;
      avgHints: number;
    } | null;
  }[];
  lessons: { slug: string; id: number; title: string; tasks: { task: number; passed: number }[] }[];
  badges: { id: string; name: string; hint: string; earned: number }[];
}

type Sort = "id" | "submissions" | "rate" | "solvers";

/** How the content is doing. The content itself is edited in the repo's content/ files. */
export function ContentTab() {
  const { data, error, loading } = useAdminData<Data>("/api/admin/content");
  const [sort, setSort] = useState<Sort>("id");
  const problems = useMemo(() => {
    const rate = (p: Data["problems"][number]) =>
      p.stats?.submissions ? p.stats.passes / p.stats.submissions : 2;
    const list = [...(data?.problems ?? [])];
    if (sort === "submissions")
      list.sort((a, b) => (b.stats?.submissions ?? 0) - (a.stats?.submissions ?? 0));
    else if (sort === "rate") list.sort((a, b) => rate(a) - rate(b));
    else if (sort === "solvers")
      list.sort((a, b) => (b.stats?.solvers ?? 0) - (a.stats?.solvers ?? 0));
    return list;
  }, [data, sort]);

  if (error) return <Notice tone="error">Could not load content stats ({error}).</Notice>;
  if (loading || !data) return <Notice>Loading…</Notice>;
  const c = data.counts;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Problems" value={c.problems} />
        <Stat label="Lessons" value={c.lessons} note={`${c.tasks} tasks`} />
        <Stat label="Theory questions" value={c.theory} />
        <Stat label="Catches" value={c.catches} />
        <Stat label="Badges" value={data.badges.length} />
      </div>
      <p className="text-ink-muted text-sm">
        Problems, lessons and questions are files in the repo (content/), checked on every build.
        Change them there. This page shows how each one is doing.
      </p>
      <Card
        title="Problems"
        action={
          <label className="text-ink-muted flex items-center gap-2 text-xs">
            Sort by
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="border-border bg-surface-1 text-foreground rounded-lg border px-2 py-1 text-sm"
            >
              <option value="id">Order</option>
              <option value="submissions">Most tried</option>
              <option value="rate">Lowest correct rate</option>
              <option value="solvers">Most solved</option>
            </select>
          </label>
        }
      >
        <div className="max-h-[32rem] overflow-auto">
          <table className="w-full min-w-[640px]">
            <thead className="bg-background sticky top-0">
              <tr className="border-border border-b">
                <th className={TH}>Problem</th>
                <th className={TH}>Level</th>
                <th className={TH}>Tries</th>
                <th className={TH}>Correct</th>
                <th className={TH}>People</th>
                <th className={TH}>Solved by</th>
                <th className={TH}>Avg tries</th>
                <th className={TH}>Avg hints</th>
              </tr>
            </thead>
            <tbody>
              {problems.map((p) => (
                <tr key={p.slug} className="border-border border-b last:border-0">
                  <td className={`${TD} max-w-64 truncate`}>
                    {p.id}. {p.title}
                  </td>
                  <td className={`${TD} text-ink-muted`}>{p.difficulty}</td>
                  <td className={`${TD} tabular-nums`}>{p.stats?.submissions ?? 0}</td>
                  <td className={`${TD} tabular-nums`}>
                    {p.stats ? pct(p.stats.passes, p.stats.submissions) : "none yet"}
                  </td>
                  <td className={`${TD} tabular-nums`}>{p.stats?.people ?? 0}</td>
                  <td className={`${TD} tabular-nums`}>{p.stats?.solvers ?? 0}</td>
                  <td className={`${TD} tabular-nums`}>{p.stats?.avgAttempts ?? 0}</td>
                  <td className={`${TD} tabular-nums`}>{p.stats?.avgHints ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Lessons: people who passed each task">
          <ul className="flex max-h-96 flex-col gap-1.5 overflow-auto text-sm">
            {data.lessons.map((l) => (
              <li key={l.slug} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate">
                  {l.id}. {l.title}
                </span>
                <span className="text-ink-muted font-mono text-xs whitespace-nowrap">
                  {l.tasks.map((t) => t.passed).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Badges: how many people have each">
          <ul className="flex max-h-96 flex-col gap-1.5 overflow-auto text-sm">
            {data.badges.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate" title={b.hint}>
                  {b.name}
                </span>
                <span className="text-ink-muted tabular-nums">{b.earned}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
