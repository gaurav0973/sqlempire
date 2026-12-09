"use client";
import type { Verdict } from "@/engine/types";
import { Check, X } from "./icons";
import { ResultTable } from "./result-table";

export function VerdictPanel({ verdict, attempts }: { verdict: Verdict; attempts: number }) {
  if (verdict.pass)
    return (
      <div role="status" className="rounded-lg border border-success/40 bg-success-soft p-4 text-sm" data-testid="verdict-pass">
        <p className="flex items-center gap-2 font-semibold text-success">
          <Check size={16} /> {verdict.title}
        </p>
        <p className="mt-1 text-ink">{verdict.message}</p>
      </div>
    );
  const d = verdict.diff;
  const cols = verdict.expectedColumns ?? [];
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-lg border border-gold/50 bg-gold-soft/60 p-4 text-sm" data-testid="verdict-fail">
      <div>
        <p className="flex items-center gap-2 font-semibold text-gold-ink">
          <X size={16} /> {verdict.title}
        </p>
        <p className="mt-1 text-ink">{verdict.message}</p>
      </div>
      {verdict.kind === "columns-count" || verdict.kind === "column-names" || verdict.kind === "column-order" ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-xs">
          <dt className="font-sans font-semibold text-ink-muted">Expected</dt>
          <dd>{cols.join(", ")}</dd>
          <dt className="font-sans font-semibold text-ink-muted">Yours</dt>
          <dd>{verdict.actualColumns?.join(", ")}</dd>
        </dl>
      ) : null}
      {d && d.missingCount > 0 ? (
        <div>
          <p className="mb-1 font-semibold text-success">
            Missing from your result ({d.missingCount}){d.missingCount > d.missing.length ? ` — first ${d.missing.length}` : ""}
          </p>
          <ResultTable columns={cols} rows={d.missing} maxHeight={180} caption="Rows missing from your result" rowClass={() => "!bg-success-soft"} />
        </div>
      ) : null}
      {d && d.extraCount > 0 ? (
        <div>
          <p className="mb-1 font-semibold text-danger">
            Extra rows that shouldn&apos;t be there ({d.extraCount}){d.extraCount > d.extra.length ? ` — first ${d.extra.length}` : ""}
          </p>
          <ResultTable columns={verdict.actualColumns ?? cols} rows={d.extra} maxHeight={180} caption="Extra rows in your result" rowClass={() => "!bg-danger-soft"} />
        </div>
      ) : null}
      {verdict.expected && attempts >= 2 ? (
        <details>
          <summary className="cursor-pointer font-medium text-primary">Show the expected output</summary>
          <div className="mt-2">
            <ResultTable columns={verdict.expected.columns} rows={verdict.expected.rows} maxHeight={220} caption="Expected output" />
          </div>
        </details>
      ) : null}
    </div>
  );
}
