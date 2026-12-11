"use client";
import { useState } from "react";
import { Button } from "../primitives";
import { Card, Notice, PersonCell, TD, TH, fmtDate } from "./admin-ui";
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

export function UsersTab({ selfId }: { selfId: string }) {
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const url = `/api/admin/users?page=${page}${applied ? `&q=${encodeURIComponent(applied)}` : ""}`;
  const { data, error, loading, reload } = useAdminData<Data>(url);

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
      {loading ? <Notice>Loading…</Notice> : null}
      {data && !data.users.length ? <Notice>No one found.</Notice> : null}
      {data?.users.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-border border-b">
                <th className={TH}>Person</th>
                <th className={TH}>Solved</th>
                <th className={TH}>Tasks</th>
                <th className={TH}>Submissions</th>
                <th className={TH}>Badges</th>
                <th className={TH}>Last seen</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u) => (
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
