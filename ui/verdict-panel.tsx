"use client";
import type { Verdict } from "@/engine/types";
import { Check, X } from "./icons";
import { ResultTable } from "./result-table";

export function VerdictPanel({ verdict, attempts }: { verdict: Verdict; attempts: number }) {
  if (verdict.pass)
    return (
      <div
        role="status"
        className="border-success/40 rounded-xl border p-4 text-sm"
        data-testid="verdict-pass"
      >
        <p className="text-success flex items-center gap-2 font-semibold">
          <Check size={16} /> {verdict.title}
        </p>
        <p className="text-ink mt-1">{verdict.message}</p>
      </div>
    );
  const d = verdict.diff;
  const cols = verdict.expectedColumns ?? [];
  return (
    <div
      role="alert"
      className="border-warning/40 flex flex-col gap-3 rounded-xl border p-4 text-sm"
      data-testid="verdict-fail"
    >
      <div>
        <p className="text-warning flex items-center gap-2 font-semibold">
          <X size={16} /> {verdict.title}
        </p>
        <p className="text-ink mt-1">{verdict.message}</p>
      </div>
      {verdict.kind === "columns-count" ||
      verdict.kind === "column-names" ||
      verdict.kind === "column-order" ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-xs">
          <dt className="text-ink-muted font-sans font-semibold">Expected</dt>
          <dd>{cols.join(", ")}</dd>
          <dt className="text-ink-muted font-sans font-semibold">Yours</dt>
          <dd>{verdict.actualColumns?.join(", ")}</dd>
        </dl>
      ) : null}
      {d && d.missingCount > 0 ? (
        <div>
          <p className="text-success mb-1 font-semibold">
            Missing from your result ({d.missingCount})
            {d.missingCount > d.missing.length ? ` (first ${d.missing.length})` : ""}
          </p>
          <ResultTable
            columns={cols}
            rows={d.missing}
            maxHeight={180}
            caption="Rows missing from your result"
            rowClass={() => "!bg-success/10"}
          />
        </div>
      ) : null}
      {d && d.extraCount > 0 ? (
        <div>
          <p className="text-danger mb-1 font-semibold">
            Extra rows that shouldn&apos;t be there ({d.extraCount})
            {d.extraCount > d.extra.length ? ` (first ${d.extra.length})` : ""}
          </p>
          <ResultTable
            columns={verdict.actualColumns ?? cols}
            rows={d.extra}
            maxHeight={180}
            caption="Extra rows in your result"
            rowClass={() => "!bg-danger/10"}
          />
        </div>
      ) : null}
      {verdict.expected && attempts >= 2 ? (
        <details>
          <summary className="text-foreground cursor-pointer font-medium underline-offset-4 hover:underline">
            Show the expected output
          </summary>
          <div className="mt-2">
            <ResultTable
              columns={verdict.expected.columns}
              rows={verdict.expected.rows}
              maxHeight={220}
              caption="Expected output"
            />
          </div>
        </details>
      ) : null}
    </div>
  );
}
