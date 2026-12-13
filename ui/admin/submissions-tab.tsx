"use client";
import { useState } from "react";
import { Button } from "../primitives";
import { CodeBlock } from "../code-text";
import { Card, ConfirmButton, Notice, PersonCell, fmtDate, Loading } from "./admin-ui";
import type { PersonInfo } from "./users-tab";
import { sendJson, useJson } from "../use-json";

interface Row {
  id: number;
  userId: string;
  kind: string;
  slug: string;
  task: number | null;
  query: string;
  pass: boolean;
  verdict: string;
  createdAt: string;
  person: PersonInfo | null;
}

/** Everyone's submissions, newest first, filterable, each with its query. */
export function SubmissionsTab() {
  const [pass, setPass] = useState("any");
  const [slug, setSlug] = useState("");
  const [appliedSlug, setAppliedSlug] = useState("");
  const [before, setBefore] = useState<number | undefined>();
  const [open, setOpen] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const url = `/api/admin/submissions?limit=30&pass=${pass}${appliedSlug ? `&slug=${encodeURIComponent(appliedSlug)}` : ""}${before ? `&before=${before}` : ""}`;
  const { data, error, loading, reload } = useJson<{ submissions: Row[] }>(url);
  const rows = data?.submissions ?? [];

  return (
    <Card
      title="Submissions"
      action={
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setBefore(undefined);
            setAppliedSlug(slug.trim());
          }}
        >
          <select
            value={pass}
            onChange={(e) => {
              setPass(e.target.value);
              setBefore(undefined);
            }}
            aria-label="Verdict filter"
            className="border-border bg-surface-1 rounded-lg border px-2 py-1.5 text-sm"
          >
            <option value="any">All</option>
            <option value="yes">Correct</option>
            <option value="no">Wrong</option>
          </select>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="Problem or lesson slug"
            aria-label="Slug filter"
            className="border-border bg-surface-1 w-48 rounded-lg border px-3 py-1.5 text-sm outline-none focus-visible:border-white/40"
          />
          <Button type="submit" size="sm" variant="soft">
            Filter
          </Button>
        </form>
      }
    >
      {msg ? <Notice>{msg}</Notice> : null}
      {error ? <Notice tone="error">Could not load submissions ({error}).</Notice> : null}
      {loading ? <Loading /> : null}
      {data && !rows.length ? <Notice>No submissions match.</Notice> : null}
      {rows.length ? (
        <ol className="divide-border divide-y">
          {rows.map((s) => (
            <li key={s.id} className="py-2.5 text-sm">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span
                  className={s.pass ? "text-success" : "text-ink-muted"}
                  aria-label={s.pass ? "Correct" : "Wrong"}
                >
                  {s.pass ? "✓" : "×"}
                </span>
                <span className="w-56 min-w-0 shrink-0">
                  <PersonCell id={s.userId} person={s.person} />
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {s.slug}
                  {s.task !== null ? `, task ${s.task + 1}` : ""}
                </span>
                <span className="text-ink-muted text-xs">{s.verdict}</span>
                <span className="text-ink-muted text-xs whitespace-nowrap">
                  {fmtDate(s.createdAt)}
                </span>
                <button
                  type="button"
                  aria-expanded={open === s.id}
                  onClick={() => setOpen(open === s.id ? null : s.id)}
                  className="text-ink-muted hover:text-foreground cursor-pointer text-xs underline underline-offset-4"
                >
                  {open === s.id ? "Hide" : "Query"}
                </button>
              </div>
              {open === s.id ? (
                <div className="mt-2 flex flex-col gap-2">
                  <CodeBlock code={s.query} />
                  <ConfirmButton
                    label="Delete this submission"
                    question="Delete it for good?"
                    yes="Yes, delete"
                    onConfirm={async () => {
                      const sent = await sendJson(`/api/admin/submissions?id=${s.id}`, "DELETE");
                      const err = sent.ok ? null : sent.error;
                      setMsg(err ? `Did not work (${err}).` : "Submission deleted.");
                      if (!err) reload();
                    }}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="flex justify-between">
        <Button size="sm" variant="soft" disabled={!before} onClick={() => setBefore(undefined)}>
          Newest
        </Button>
        <Button
          size="sm"
          variant="soft"
          disabled={rows.length < 30}
          onClick={() => setBefore(rows[rows.length - 1]?.id)}
        >
          Older
        </Button>
      </div>
    </Card>
  );
}
