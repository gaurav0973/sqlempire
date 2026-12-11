"use client";
import { useEffect, useState } from "react";
import type { SubmissionRow } from "@/lib/answer-check";
import { usePlay } from "@/store/use-play";
import { Button } from "./primitives";
import { CodeBlock } from "./code-text";
import { Check } from "./icons";

export const VERDICTS: Record<string, string> = {
  pass: "Correct",
  error: "Did not run",
  "columns-count": "Wrong columns",
  "column-names": "Wrong column names",
  "column-order": "Columns out of order",
  "row-count": "Wrong number of rows",
  rows: "Some values differ",
  order: "Wrong order",
};

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/**
 * The learner's past submissions for this problem or lesson, newest first, from GET /api/submissions.
 * Reloads after each new verdict. Any of them can be put back in the editor.
 */
export function SubmissionsList({ kind, slug }: { kind: "problem" | "lesson"; slug: string }) {
  const verdict = usePlay((s) => s.verdict);
  const [rows, setRows] = useState<SubmissionRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/submissions?${kind}=${encodeURIComponent(slug)}&limit=20`, {
      signal: ctrl.signal,
      credentials: "same-origin",
    })
      .then((r) =>
        r.ok ? (r.json() as Promise<{ submissions: SubmissionRow[] }>) : Promise.reject(),
      )
      .then((b) => {
        setRows(b.submissions);
        setFailed(false);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true);
      });
    return () => ctrl.abort();
  }, [kind, slug, verdict]);

  if (failed && !rows)
    return (
      <p className="text-ink-muted text-sm">
        Could not load your submissions. Reload to try again.
      </p>
    );
  if (!rows)
    return (
      <p className="text-ink-muted text-sm" role="status">
        Loading…
      </p>
    );
  if (!rows.length)
    return (
      <p className="text-ink-muted text-sm">
        No submissions yet. Press Submit and each one is kept here.
      </p>
    );
  return (
    <ol className="flex flex-col gap-2" data-testid="submissions">
      {rows.map((r) => (
        <li key={r.id} className="border-border rounded-xl border p-3 text-sm">
          <button
            type="button"
            onClick={() => setOpen(open === r.id ? null : r.id)}
            aria-expanded={open === r.id}
            className="flex w-full cursor-pointer items-center gap-2 text-left"
          >
            <span className={r.pass ? "text-success" : "text-ink-muted"}>
              {r.pass ? <Check size={13} /> : "×"}
            </span>
            <span className={r.pass ? "highlight" : ""}>{VERDICTS[r.verdict] ?? r.verdict}</span>
            {r.task !== null ? (
              <span className="text-ink-muted text-xs">Task {r.task + 1}</span>
            ) : null}
            <span className="text-ink-muted ml-auto text-xs tabular-nums">{when(r.createdAt)}</span>
          </button>
          {open === r.id ? (
            <div className="mt-3 flex flex-col gap-2">
              <CodeBlock code={r.query} />
              <Button
                size="sm"
                variant="soft"
                className="self-start"
                onClick={() => usePlay.getState().setSql(r.query)}
              >
                Put back in the editor
              </Button>
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
