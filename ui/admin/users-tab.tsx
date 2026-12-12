"use client";
import { useMemo, useState } from "react";
import { Button } from "../primitives";
import { Card, Notice, PersonCell, TD, TH, fmtDate, Loading } from "./admin-ui";
import { useAdminData } from "./use-admin-data";
import { UserPanel } from "./user-panel";

export interface PersonInfo {
  id: string;
  name: string;
  email: string | null;
  imageUrl: string;
  admin: boolean;
  banned: boolean;
  signedUpAt: string;
}
interface UserRow {
  id: string;
  lastSeenAt: string;
  seenToday: boolean;
  solved: number;
  tasks: number;
  submissions: number;
  badges: number;
  person: PersonInfo | null;
}
interface Data {
  total: number;
  page: number;
  pageSize: number;
  users: UserRow[];
}

type SortKey = "solved" | "tasks" | "submissions" | "badges" | "lastSeenAt";

export function UsersTab({ selfId }: { selfId: string }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "lastSeenAt", dir: -1 });
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const url = `/api/admin/users?page=${page}${applied ? `&q=${encodeURIComponent(applied)}` : ""}`;
  const { data, error, loading, reload } = useAdminData<Data>(url);

  const sorted = useMemo(
    () =>
      [...(data?.users ?? [])].sort((a, b) => {
        const x = sort.key === "lastSeenAt" ? Date.parse(a.lastSeenAt) : a[sort.key];
        const y = sort.key === "lastSeenAt" ? Date.parse(b.lastSeenAt) : b[sort.key];
        return (x - y) * sort.dir;
      }),
    [data, sort],
  );
  const head = (key: SortKey, label: string) => (
    <th
      className={TH}
      aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : -1 }))}
        className="hover:text-foreground flex cursor-pointer items-center gap-1"
      >
        {label}
        <span aria-hidden="true" className={sort.key === key ? "text-foreground" : "opacity-0"}>
          {sort.dir === 1 ? "↑" : "↓"}
        </span>
      </button>
    </th>
  );

  if (open)
    return (
      <UserPanel
        id={open}
        selfId={selfId}
        onBack={() => {
          setOpen(null);
          reload();
        }}
      />
    );

  return (
    <Card
      title={data ? `${data.total} ${data.total === 1 ? "person" : "people"}` : "People"}
      action={
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setApplied(q.trim());
          }}
          role="search"
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email or id"
            aria-label="Search people"
            className="border-border bg-surface-1 w-56 rounded-lg border px-3 py-1.5 text-sm outline-none focus-visible:border-white/40"
          />
          <Button type="submit" size="sm" variant="soft">
            Search
          </Button>
          {applied ? (
            <Button
              size="sm"
              variant="soft"
              onClick={() => {
                setQ("");
                setApplied("");
                setPage(0);
              }}
            >
              Clear
            </Button>
          ) : null}
        </form>
      }
    >
      {error ? <Notice tone="error">Could not load people ({error}).</Notice> : null}
      {loading ? <Loading /> : null}
      {data && !data.users.length ? <Notice>No one found.</Notice> : null}
      {data?.users.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-border border-b">
                <th className={TH}>Person</th>
                {head("solved", "Solved")}
                {head("tasks", "Tasks")}
                {head("submissions", "Submissions")}
                {head("badges", "Badges")}
                {head("lastSeenAt", "Last seen")}
              </tr>
            </thead>
            <tbody>
              {sorted.map((u) => (
                <tr
                  key={u.id}
                  className="border-border hover:bg-surface-2/50 border-b last:border-0"
                >
                  <td className={TD}>
                    <button
                      type="button"
                      onClick={() => setOpen(u.id)}
                      className="cursor-pointer text-left"
                    >
                      <PersonCell id={u.id} person={u.person} />
                    </button>
                  </td>
                  <td className={`${TD} tabular-nums`}>{u.solved}</td>
                  <td className={`${TD} tabular-nums`}>{u.tasks}</td>
                  <td className={`${TD} tabular-nums`}>{u.submissions}</td>
                  <td className={`${TD} tabular-nums`}>{u.badges}</td>
                  <td className={`${TD} text-ink-muted whitespace-nowrap`}>
                    {u.seenToday ? (
                      <span className="text-success mr-2 text-[10px]" title="Seen in the last day">
                        ●
                      </span>
                    ) : null}
                    {fmtDate(u.lastSeenAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {data && data.total > data.pageSize ? (
        <div className="flex items-center justify-between text-sm">
          <Button size="sm" variant="soft" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-ink-muted text-xs">
            Page {page + 1} of {Math.ceil(data.total / data.pageSize)}
          </span>
          <Button
            size="sm"
            variant="soft"
            disabled={(page + 1) * data.pageSize >= data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
