import type { SqlValue } from "@/engine/types";

export function formatValue(v: SqlValue): string {
  if (v === null) return "NULL";
  if (typeof v === "number")
    return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6);
  return v;
}

export function Cell({ value }: { value: SqlValue }) {
  if (value === null)
    return (
      <span className="border-border text-ink-muted rounded border px-1 font-mono text-[10px] font-semibold tracking-wide">
        NULL
      </span>
    );
  if (typeof value === "number") return <span className="tabular-nums">{formatValue(value)}</span>;
  if (value === "") return <span className="text-ink-muted italic">(empty)</span>;
  // Make leading/trailing spaces visible (important for TRIM levels).
  const m = value.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
  return (
    <span className="whitespace-pre">
      {m[1] ? (
        <span
          className="outline-warning/50 text-warning rounded-sm outline outline-1"
          title="leading spaces"
        >
          {m[1].replace(/ /g, "·")}
        </span>
      ) : null}
      {m[2]}
      {m[3] ? (
        <span
          className="outline-warning/50 text-warning rounded-sm outline outline-1"
          title="trailing spaces"
        >
          {m[3].replace(/ /g, "·")}
        </span>
      ) : null}
    </span>
  );
}
