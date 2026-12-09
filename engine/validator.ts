import type { DiffInfo, ResultSet, SqlValue, Verdict } from "./types";

export interface CompareOptions {
  orderMatters: boolean;
  checkColumnNames: boolean;
  /** Absolute tolerance for numbers. */
  epsilon?: number;
}

const DEFAULT_EPS = 1e-6;
const MAX_DIFF_ROWS = 20;

export function valuesEqual(a: SqlValue, b: SqlValue, eps = DEFAULT_EPS): boolean {
  if (a === null || b === null) return a === b;
  if (typeof a === "number" && typeof b === "number") {
    if (a === b) return true;
    return Math.abs(a - b) <= Math.max(eps, Math.abs(b) * 1e-9);
  }
  return a === b;
}

/** A canonical key for a value, stable under float noise. Used for multiset comparisons. */
export function valueKey(v: SqlValue, eps = DEFAULT_EPS): string {
  if (v === null) return "∅";
  if (typeof v === "number") {
    const digits = Math.max(0, Math.round(-Math.log10(eps)));
    const r = Number(v.toFixed(digits));
    return `n:${Object.is(r, -0) ? 0 : r}`;
  }
  return `s:${v}`;
}

export function rowKey(row: SqlValue[], eps = DEFAULT_EPS): string {
  return row.map((v) => valueKey(v, eps)).join("␟");
}

function rowsEqual(a: SqlValue[], b: SqlValue[], eps: number) {
  return a.length === b.length && a.every((v, i) => valuesEqual(v, b[i]!, eps));
}

const norm = (c: string) => c.trim().toLowerCase();

/** Multiset difference: rows in `a` not matched in `b`. */
function multisetDiff(a: SqlValue[][], b: SqlValue[][], eps: number): SqlValue[][] {
  const counts = new Map<string, number>();
  for (const r of b) {
    const k = rowKey(r, eps);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const out: SqlValue[][] = [];
  for (const r of a) {
    const k = rowKey(r, eps);
    const c = counts.get(k) ?? 0;
    if (c > 0) counts.set(k, c - 1);
    else out.push(r);
  }
  return out;
}

function diffOf(actual: SqlValue[][], expected: SqlValue[][], eps: number): DiffInfo {
  const missing = multisetDiff(expected, actual, eps);
  const extra = multisetDiff(actual, expected, eps);
  return {
    missing: missing.slice(0, MAX_DIFF_ROWS),
    extra: extra.slice(0, MAX_DIFF_ROWS),
    missingCount: missing.length,
    extraCount: extra.length,
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Compare the learner's result with the reference. Produces a specific, actionable verdict —
 * never just "wrong".
 */
export function compareResults(
  actual: ResultSet,
  expected: ResultSet,
  opts: CompareOptions,
): Verdict {
  const eps = opts.epsilon ?? DEFAULT_EPS;
  const base = { expectedColumns: expected.columns, actualColumns: actual.columns, expected };

  // 1. Column count.
  if (actual.columns.length !== expected.columns.length) {
    const more = actual.columns.length > expected.columns.length;
    return {
      ...base,
      pass: false,
      kind: "columns-count",
      title: more ? "Too many columns" : "Missing columns",
      message: `Your result has ${plural(actual.columns.length, "column")}, but the answer needs ${plural(expected.columns.length, "column")}: ${expected.columns.join(", ")}. ${more ? "Remove the extra ones from your SELECT list." : "Add the missing ones to your SELECT list."}`,
    };
  }

  // 2. Column names (and order).
  if (opts.checkColumnNames) {
    const a = actual.columns.map(norm);
    const e = expected.columns.map(norm);
    if (a.some((c, i) => c !== e[i])) {
      const sameSet = [...a].sort().join("|") === [...e].sort().join("|");
      if (sameSet) {
        return {
          ...base,
          pass: false,
          kind: "column-order",
          title: "Columns in a different order",
          message: `You have the right columns, but in the wrong order. Expected: ${expected.columns.join(", ")}. Reorder the items in your SELECT list.`,
        };
      }
      const wrong = actual.columns
        .map((c, i) => ({ got: c, want: expected.columns[i]! }))
        .filter((x) => norm(x.got) !== norm(x.want));
      const valuesMatch =
        actual.rows.length === expected.rows.length &&
        diffOf(actual.rows, expected.rows, eps).missingCount === 0;
      return {
        ...base,
        pass: false,
        kind: "column-names",
        title: valuesMatch ? "Right data, wrong column names" : "Column names don't match",
        message:
          wrong
            .slice(0, 3)
            .map((x) => `"${x.got}" should be named "${x.want}"`)
            .join("; ") +
          `. ${valuesMatch ? "Your values are correct! " : ""}Use AS to rename a column, e.g. SELECT ... AS ${wrong[0]!.want}.`,
      };
    }
  }

  // 3. Rows.
  const diff = diffOf(actual.rows, expected.rows, eps);
  if (diff.missingCount === 0 && diff.extraCount === 0) {
    if (opts.orderMatters) {
      const at = actual.rows.findIndex((r, i) => !rowsEqual(r, expected.rows[i]!, eps));
      if (at !== -1)
        return {
          ...base,
          pass: false,
          kind: "order",
          title: "Right rows, wrong order",
          message: `Every row is correct, but the order matters here. Row ${at + 1} should come in a different position. Check your ORDER BY (column and ASC/DESC).`,
          orderMismatchAt: at,
        };
    }
    return {
      ...base,
      pass: true,
      kind: "pass",
      title: "Correct",
      message: `All ${plural(expected.rows.length, "row")} match the expected result.`,
    };
  }

  if (actual.rows.length !== expected.rows.length) {
    const more = actual.rows.length > expected.rows.length;
    const hint = more
      ? "Your query returns rows that shouldn't be there. Tighten your WHERE/HAVING, or check for duplicates (DISTINCT) or a join that multiplies rows."
      : "Some expected rows are missing. Your filter may be too strict, or you may need a LEFT JOIN to keep unmatched rows.";
    return {
      ...base,
      pass: false,
      kind: "row-count",
      title: more ? "Too many rows" : "Too few rows",
      message: `Expected ${plural(expected.rows.length, "row")}, but your query returned ${actual.rows.length}. ${hint}`,
      diff,
    };
  }
  return {
    ...base,
    pass: false,
    kind: "rows",
    title: "Some values differ",
    message: `The row count is right (${expected.rows.length}), but ${plural(diff.extraCount, "row")} ${diff.extraCount === 1 ? "doesn't" : "don't"} match. Compare the highlighted rows below with the expected ones.`,
    diff,
  };
}
