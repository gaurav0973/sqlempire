"use client";
import { useState } from "react";
import { ALL_BADGES } from "@/lib/admin-badges";
import { Badge, Button } from "../primitives";
import { CodeBlock } from "../code-text";
import { Card, ConfirmButton, Notice, PersonCell, TD, TH, fmtDate, Loading } from "./admin-ui";
import type { PersonInfo } from "./users-tab";
import { sendJson, useJson } from "../use-json";

interface Detail {
  detail: {
    user: {
      solved: number;
      tasks: number;
      submissions: number;
      badges: number;
      lastSeenAt: string;
      createdAt: string;
    };
    problems: {
      slug: string;
      solved: boolean;
      solvedAt: string | null;
      attempts: number;
      hintsUsed: number;
    }[];
    lessonTasks: { lesson: string; task: number; completedAt: string }[];
    activity: { day: string; attempts: number; solves: number; tasks: number }[];
    badges: { id: string; earnedAt: string }[];
    submissions: {
      id: number;
      kind: string;
      slug: string;
      task: number | null;
      query: string;
      pass: boolean;
      verdict: string;
      createdAt: string;
    }[];
  } | null;
  person: PersonInfo | null;
}

/** One person: who they are, what they have done, and what an admin can do to them. */
export function UserPanel({
  id,
  selfId,
  onBack,
}: {
  id: string;
  selfId: string;
  onBack: () => void;
}) {
  const { data, error, loading, reload } = useJson<Detail>(`/api/admin/users/${id}`);
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [badge, setBadge] = useState(ALL_BADGES[0]!.id);

  const act = async (body: Record<string, unknown>, done: string) => {
    setMsg(null);
    const sent = await sendJson(`/api/admin/users/${id}`, "POST", body);
    const err = sent.ok ? null : sent.error;
    setMsg(err ? `Did not work (${err}).` : done);
    if (!err && body.action === "delete") return onBack();
    if (!err) reload();
  };

  if (error) return <Notice tone="error">Could not load this person ({error}).</Notice>;
  if (loading || !data) return <Loading />;
  const { detail, person } = data;
  const self = id === selfId;
  const earned = new Set(detail?.badges.map((b) => b.id));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button size="sm" variant="soft" onClick={onBack}>
          Back to people
        </Button>
        <div className="flex items-center gap-2">
          {person?.admin ? <Badge tone="special">Admin</Badge> : null}
          {person?.banned ? <Badge tone="danger">Banned</Badge> : null}
          {self ? <Badge>You</Badge> : null}
        </div>
      </div>
      <Card>
        <PersonCell id={id} person={person} />
        <dl className="text-ink-muted grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
          <div>
            <dt>Signed up</dt>
            <dd className="text-foreground">{fmtDate(person?.signedUpAt)}</dd>
          </div>
          <div>
            <dt>Last seen</dt>
            <dd className="text-foreground">{fmtDate(detail?.user.lastSeenAt)}</dd>
          </div>
          <div>
            <dt>Solved</dt>
            <dd className="text-foreground">{detail?.user.solved ?? 0}</dd>
          </div>
          <div>
            <dt>Lesson tasks</dt>
            <dd className="text-foreground">{detail?.user.tasks ?? 0}</dd>
          </div>
        </dl>
        <p className="text-ink-muted font-mono text-[11px] break-all">{id}</p>
      </Card>

      <Card title="Actions">
        {msg ? <Notice>{msg}</Notice> : null}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              aria-label="Badge"
              className="border-border bg-surface-1 rounded-lg border px-2 py-1.5 text-sm"
            >
              {ALL_BADGES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {earned.has(b.id) ? " (earned)" : ""}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="soft"
              disabled={earned.has(badge)}
              onClick={() => act({ action: "grantBadge", badgeId: badge }, "Badge given.")}
            >
              Give badge
            </Button>
            <Button
              size="sm"
              variant="soft"
              disabled={!earned.has(badge)}
              onClick={() => act({ action: "revokeBadge", badgeId: badge }, "Badge taken away.")}
            >
              Take badge away
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {person?.admin ? (
              <ConfirmButton
                label="Remove admin"
                question="Remove this person's admin access?"
                yes="Yes, remove"
                disabled={self}
                onConfirm={() => act({ action: "removeAdmin" }, "No longer an admin.")}
              />
            ) : (
              <ConfirmButton
                label="Make admin"
                question="Give this person full admin access?"
                yes="Yes, make admin"
                disabled={!person}
                onConfirm={() => act({ action: "makeAdmin" }, "Now an admin.")}
              />
            )}
            <ConfirmButton
              label="Reset progress"
              question="Erase their progress, activity, submissions and badges?"
              yes="Yes, reset"
              disabled={!detail}
              onConfirm={() => act({ action: "reset" }, "Progress reset.")}
            />
            <ConfirmButton
              label="Delete their data"
              question="Delete everything saved about them here? This cannot be undone."
              yes="Yes, delete"
              disabled={!detail || self}
              onConfirm={() => act({ action: "delete" }, "Deleted.")}
            />
          </div>
          {self ? (
            <p className="text-ink-muted text-xs">
              You cannot remove your own admin access or delete your own data.
            </p>
          ) : null}
          <p className="text-ink-muted text-xs">
            Deleting data keeps their sign-in account. To remove the account itself, use the Clerk
            dashboard.
          </p>
        </div>
      </Card>

      {detail ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Card title={`Problems (${detail.problems.length})`}>
              <div className="max-h-72 overflow-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-border border-b">
                      <th className={TH}>Problem</th>
                      <th className={TH}>Solved</th>
                      <th className={TH}>Tries</th>
                      <th className={TH}>Hints</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.problems.map((p) => (
                      <tr key={p.slug} className="border-border border-b last:border-0">
                        <td className={`${TD} max-w-48 truncate`}>{p.slug}</td>
                        <td className={TD}>{p.solved ? "Yes" : "No"}</td>
                        <td className={`${TD} tabular-nums`}>{p.attempts}</td>
                        <td className={`${TD} tabular-nums`}>{p.hintsUsed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card title={`Badges (${detail.badges.length})`}>
              {detail.badges.length ? (
                <ul className="flex flex-col gap-1 text-sm">
                  {detail.badges.map((b) => (
                    <li key={b.id} className="flex justify-between gap-3">
                      <span>{ALL_BADGES.find((x) => x.id === b.id)?.name ?? b.id}</span>
                      <span className="text-ink-muted text-xs">{fmtDate(b.earnedAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Notice>None yet.</Notice>
              )}
              <p className="text-ink-muted text-xs">
                Lessons: {new Set(detail.lessonTasks.map((t) => t.lesson)).size} started,{" "}
                {detail.lessonTasks.length} tasks passed. Active on {detail.activity.length} of the
                last 60 days.
              </p>
            </Card>
          </div>
          <Card title={`Latest submissions (${detail.submissions.length})`}>
            {detail.submissions.length ? (
              <ol className="divide-border divide-y">
                {detail.submissions.map((s) => (
                  <li key={s.id} className="py-2 text-sm">
                    <button
                      type="button"
                      aria-expanded={open === s.id}
                      onClick={() => setOpen(open === s.id ? null : s.id)}
                      className="flex w-full cursor-pointer items-center gap-3 text-left"
                    >
                      <span className={s.pass ? "text-success" : "text-ink-muted"}>
                        {s.pass ? "✓" : "×"}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {s.slug}
                        {s.task !== null ? `, task ${s.task + 1}` : ""}
                      </span>
                      <span className="text-ink-muted text-xs">{s.verdict}</span>
                      <span className="text-ink-muted w-36 text-right text-xs">
                        {fmtDate(s.createdAt)}
                      </span>
                    </button>
                    {open === s.id ? (
                      <div className="mt-2">
                        <CodeBlock code={s.query} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <Notice>No submissions.</Notice>
            )}
          </Card>
        </>
      ) : (
        <Notice>This account has not saved anything here yet.</Notice>
      )}
    </div>
  );
}
