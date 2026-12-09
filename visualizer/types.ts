import type { FriendlyError, ResultSet, SqlValue } from "@/engine/types";

export type Range = [start: number, end: number];

export interface VizTable {
  columns: string[];
  rows: SqlValue[][];
  truncated: boolean;
}

export type StageKind =
  | "cte"
  | "source"
  | "join"
  | "subquery"
  | "where"
  | "group"
  | "having"
  | "select"
  | "distinct"
  | "order"
  | "limit"
  | "union"
  | "result";

interface StageBase {
  id: string;
  kind: StageKind;
  /** Clause label shown on the timeline, e.g. "WHERE". */
  clause: string;
  /** One-line plain-English explanation. */
  explanation: string;
  /** Source range of the clause in the learner's SQL (for editor highlighting). */
  range?: Range;
  /** Optional extra detail. */
  note?: string;
}

/** A table appearing: FROM source, CTE, uncorrelated subquery result, or the final result. */
export interface TableStage extends StageBase {
  kind: "source" | "cte" | "subquery" | "union" | "result";
  name?: string;
  /** Heading override, e.g. "Part 2 result". */
  title?: string;
  table: VizTable;
  /** UNION: which part (0, 1, ...) each row came from, for colouring. */
  bands?: number[];
}

export interface JoinStage extends StageBase {
  kind: "join";
  joinType: string;
  condition?: string;
  left: VizTable;
  leftLabel: string;
  right: VizTable;
  rightLabel: string;
  output: VizTable;
  /** For each output row: [left row index | null, right row index | null]. */
  pairs: Array<[number | null, number | null]>;
  /** Left rows that matched nothing (shown for inner joins as dropped). */
  unmatchedLeft: number[];
  unmatchedRight: number[];
}

/** Rows being removed: WHERE, HAVING, DISTINCT, LIMIT. */
export interface FilterStage extends StageBase {
  kind: "where" | "having" | "distinct" | "limit";
  input: VizTable;
  kept: boolean[];
  output: VizTable;
  /** HAVING/WHERE: per-input-row reason value (e.g. the evaluated condition). */
  condition?: string;
  keptCount: number;
  totalCount: number;
}

export interface GroupStage extends StageBase {
  kind: "group";
  input: VizTable;
  keyLabels: string[];
  /** Bucket index for each input row. */
  rowBucket: number[];
  buckets: { key: SqlValue[]; size: number }[];
  /** True when there is no GROUP BY but aggregates collapse everything into one group. */
  implicit: boolean;
}

export interface SelectStage extends StageBase {
  kind: "select";
  input: VizTable;
  output: VizTable;
  grouped: boolean;
  /** Ungrouped: output row i comes from input row rowSource[i]. Grouped: from bucket rowSource[i]. */
  rowSource: number[];
  /** Output columns computed by aggregates (animated count-up) or window functions. */
  aggregateColumns: number[];
  windowColumns: number[];
  /** Input columns referenced by the output (highlighted as "kept"). */
  usedInputColumns: number[];
  /** Window functions: partition index for each output row (for colouring). */
  partitions?: number[];
  buckets?: { key: SqlValue[]; size: number }[];
}

export interface OrderStage extends StageBase {
  kind: "order";
  input: VizTable;
  output: VizTable;
  /** Output row i was input row perm[i]. */
  perm: number[];
  terms: string;
}

export type Stage = TableStage | JoinStage | FilterStage | GroupStage | SelectStage | OrderStage;

export type Viz = { supported: true; stages: Stage[] } | { supported: false; reason: string };

export type VizOutcome =
  { ok: true; final: ResultSet; viz: Viz } | { ok: false; error: FriendlyError };
