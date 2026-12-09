export type SqlValue = string | number | null;

export interface ResultSet {
  columns: string[];
  rows: SqlValue[][];
  /** True when more rows existed than the cap allowed. */
  truncated: boolean;
}

/** Anything that can run a read-only query with a row cap. Implemented over sql.js. */
export interface Executor {
  query(sql: string, maxRows: number): ResultSet;
}

export interface FriendlyError {
  title: string;
  explanation: string;
  suggestion?: string;
  /** Original SQLite message, shown in a collapsible "technical details". */
  raw?: string;
  kind: "syntax" | "schema" | "blocked" | "timeout" | "runtime" | "internal";
}

export type RunOutcome =
  | { ok: true; result: ResultSet; ms: number }
  | { ok: false; error: FriendlyError };

export interface DiffInfo {
  missing: SqlValue[][];
  extra: SqlValue[][];
  missingCount: number;
  extraCount: number;
}

export type VerdictKind =
  | "pass"
  | "error"
  | "columns-count"
  | "column-names"
  | "column-order"
  | "row-count"
  | "rows"
  | "order";

export interface Verdict {
  pass: boolean;
  kind: VerdictKind;
  title: string;
  message: string;
  expectedColumns?: string[];
  actualColumns?: string[];
  diff?: DiffInfo;
  /** First row index where order differs (ordered levels). */
  orderMismatchAt?: number;
  expected?: ResultSet;
}

export type CheckOutcome =
  | { ok: true; run: ResultSet; ms: number; verdict: Verdict }
  | { ok: false; error: FriendlyError };

export interface SchemaInfo {
  tables: { name: string; columns: string[] }[];
}

/** Hard limits applied to learner queries. */
export const LIMITS = {
  /** Rows returned to the UI for a normal run. */
  displayRows: 1000,
  /** Rows compared when validating. */
  validateRows: 5000,
  /** Rows used by each visualizer stage. */
  vizRows: 200,
  /** Watchdog timeouts (ms), enforced on the main thread. */
  runTimeoutMs: 4000,
  vizTimeoutMs: 8000,
} as const;
