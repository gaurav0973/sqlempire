import type { SqlValue } from "@/engine/types";
import type { Range, Stage, VizTable } from "./types";

/**
 * The canvas model. The engine hands us stages ("WHERE kept these rows"); the canvas wants a chain of
 * tables where every row knows which row(s) it came from, so rows can fly from one table to the next.
 *
 * Inputs (the tables the problem gives) are always on the canvas. Each clause then adds one card to the
 * right. A clause that rejects rows (WHERE, HAVING, DISTINCT, LIMIT) marks them on the card before it
 * instead of making that card disappear, so nothing vanishes without a reason.
 */

/** Rows drawn per card; anything beyond is summarised as "+N more rows". */
export const FLOW_MAX_ROWS = 30;

export interface FlowInputTable {
  name: string;
  columns: string[];
  rows: SqlValue[][];
}

export interface RowRef {
  card: string;
  row: number;
}

export interface RowVerdict {
  /** The step that produced this verdict; it shows once that step is visible. */
  by: string;
  pass: boolean;
  label: string;
  /** The clause condition, for the tooltip. */
  text?: string;
}

export interface FlowRow {
  cells: SqlValue[];
  /** A LEFT JOIN row that found no partner on one side. */
  unmatched?: boolean;
  /** The step that rejected this row; it only shows as rejected once that step is visible. */
  outBy?: string;
  verdict?: RowVerdict;
  from: RowRef[];
  /** GROUP BY bucket or window partition, for colour. */
  bucket?: number;
  /** A label drawn above this row (start of a GROUP BY bucket). */
  groupHeader?: string;
}

export interface FlowCard {
  id: string;
  kind: "input" | "step";
  /** Clause tag, e.g. "WHERE" (inputs use "TABLE"). */
  clause: string;
  title: string;
  subtitle?: string;
  columns: string[];
  /** For joins: which input (tone index) each column came from. */
  colTone?: number[];
  /** Pixel width of each column. */
  colPx: number[];
  rows: FlowRow[];
  /** Real row count (rows is capped at FLOW_MAX_ROWS). */
  total: number;
  tone: number;
  aggregateColumns: number[];
  isGroup?: boolean;
  /** For a UNION: which part (0, 1, 2 ...) this card belongs to. The canvas stacks parts as lanes. */
  lane?: number;
  /** Changes whenever the card's contents change; used to decide what animates. */
  sig: string;
}

export interface FlowStep {
  id: string;
  clause: string;
  explanation: string;
  range?: Range;
  /** Input cards this clause reads (they light up). */
  uses: string[];
  /** The card this clause adds, if any. */
  cardId?: string;
}

export interface Flow {
  inputs: FlowCard[];
  /** Step cards, in the order the steps add them. */
  cards: FlowCard[];
  steps: FlowStep[];
  /** The card holding the query's final result. */
  finalId: string | null;
}

/** Tone indexes (into the --b0..--b7 palette) given to the input tables, in order. */
const INPUT_TONES = [1, 3, 2, 4, 5, 7];
const OUTPUT_TONE = 0;

const fmt = (v: SqlValue): string => (v === null ? "NULL" : String(v));

function colWidths(columns: string[], rows: SqlValue[][]): number[] {
  return columns.map((c, j) => {
    let len = c.length;
    for (const r of rows) len = Math.max(len, fmt(r[j] ?? null).length);
    return Math.round(Math.min(150, Math.max(54, len * 7.4 + 16)));
  });
}

function sigOf(columns: string[], rows: FlowRow[]): string {
  return columns.join(",") + "|" + rows.map((r) => r.cells.map(fmt).join(",")).join(";");
}

interface CardInit {
  id: string;
  kind: FlowCard["kind"];
  clause: string;
  title: string;
  subtitle?: string;
  table: VizTable | FlowInputTable;
  tone: number;
  from?: (i: number) => RowRef[];
  colTone?: number[];
  aggregateColumns?: number[];
}

function mkCard(init: CardInit): FlowCard {
  const shown = init.table.rows.slice(0, FLOW_MAX_ROWS);
  const rows: FlowRow[] = shown.map((cells, i) => ({ cells, from: init.from?.(i) ?? [] }));
  return {
    id: init.id,
    kind: init.kind,
    clause: init.clause,
    title: init.title,
    subtitle: init.subtitle,
    columns: init.table.columns,
    colTone: init.colTone,
    colPx: colWidths(init.table.columns, shown),
    rows,
    total: init.table.rows.length,
    tone: init.tone,
    aggregateColumns: init.aggregateColumns ?? [],
    sig: sigOf(init.table.columns, rows),
  };
}

/** The first word of a label such as "Visits v". */
const baseName = (label: string) => label.trim().split(/\s+/)[0] ?? label;

export function buildFlow(stages: Stage[], tables: FlowInputTable[]): Flow {
  const inputs = tables.map((t, i) =>
    mkCard({
      id: `in:${t.name}`,
      kind: "input",
      clause: "TABLE",
      title: t.name,
      table: t,
      tone: INPUT_TONES[i % INPUT_TONES.length]!,
    }),
  );

  const findByName = (label: string) =>
    inputs.find((c) => c.title.toLowerCase() === baseName(label).toLowerCase());
  const findByTable = (t: VizTable, name?: string) => {
    const named = name ? findByName(name) : undefined;
    if (named) return named;
    // An alias prefixes the columns ("v.visit_id"), so compare the bare names.
    const bare = (cols: string[]) => cols.map((c) => c.split(".").pop()).join(",");
    const key = (rows: unknown[][]) =>
      rows
        .map((r) => JSON.stringify(r))
        .sort()
        .join("\n");
    const hit = inputs.find(
      (c, i) =>
        c.total === t.rows.length &&
        bare(c.columns) === bare(t.columns) &&
        key(tables[i]!.rows) === key(t.rows),
    );
    // The engine reads a table in primary-key order, which may differ from the order it was written
    // in. Show the input in the engine's order so every row link points at the right row.
    if (
      hit &&
      JSON.stringify(hit.rows.map((r) => r.cells)) !==
        JSON.stringify(t.rows.slice(0, FLOW_MAX_ROWS))
    ) {
      hit.rows = t.rows.slice(0, FLOW_MAX_ROWS).map((cells) => ({ cells, from: [] }));
      hit.sig = sigOf(hit.columns, hit.rows);
    }
    return hit;
  };

  const cards: FlowCard[] = [];
  const steps: FlowStep[] = [];
  /** The table the next clause reads from. */
  let cur: FlowCard | null = null;
  /** The result card of each part of a UNION, in order. */
  const partCards: FlowCard[] = [];
  /** The latest inner-query card, for a SELECT that has no FROM and reads only from it. */
  let sideCard: FlowCard | null = null;
  const rowRef = (card: FlowCard | null, i: number): RowRef[] =>
    card && i < card.rows.length ? [{ card: card.id, row: i }] : [];

  for (const stage of stages) {
    if (stage.kind === "result") continue;
    const id = `s${steps.length}`;
    const step: FlowStep = {
      id,
      clause: stage.clause,
      explanation: stage.explanation,
      range: stage.range,
      uses: [],
    };
    const add = (card: FlowCard) => {
      const part = /^p(\d+)-/.exec(stage.id);
      if (part) card.lane = Number(part[1]);
      cards.push(card);
      step.cardId = card.id;
      cur = card;
    };

    switch (stage.kind) {
      case "source": {
        const input = findByTable(stage.table, stage.name);
        if (input) {
          step.uses.push(input.id);
          cur = input;
        } else {
          add(
            mkCard({
              id: `${id}:source`,
              kind: "step",
              clause: stage.clause,
              title: stage.title ?? stage.name ?? "FROM",
              table: stage.table,
              tone: OUTPUT_TONE,
            }),
          );
        }
        break;
      }
      case "cte":
      case "subquery":
      case "union": {
        // A CTE or an inner query runs on the side: the next clause still reads the table it was
        // reading before. Only a union's result carries on down the chain.
        const before = cur as FlowCard | null;
        // A stacked union row comes from one row of one part: bands says which part, and the rows of
        // a part keep their order.
        const bands = stage.kind === "union" ? (stage.bands ?? []) : [];
        const from = (i: number): RowRef[] => {
          if (stage.kind !== "union") return [];
          const band = bands[i];
          const card = band === undefined ? undefined : partCards[band];
          if (!card) return [];
          let within = 0;
          for (let j = 0; j < i; j++) if (bands[j] === band) within++;
          return rowRef(card, within);
        };
        const made = mkCard({
          id: `${id}:${stage.kind}`,
          kind: "step",
          clause: stage.clause,
          title: stage.title ?? stage.name ?? stage.clause,
          table: stage.table,
          tone: OUTPUT_TONE,
          from,
        });
        add(made);
        if (stage.kind === "subquery" && /^Part \d+ result$/.test(stage.title ?? ""))
          partCards.push(made);
        if (stage.kind === "subquery") sideCard = made;
        if (stage.kind !== "union") cur = before;
        break;
      }
      case "join": {
        const left = cur;
        const right = findByName(stage.rightLabel);
        if (left?.kind === "input") step.uses.push(left.id);
        if (right) step.uses.push(right.id);
        const leftN = stage.left.columns.length;
        const leftTone = left?.tone ?? INPUT_TONES[0]!;
        const rightTone = right?.tone ?? INPUT_TONES[1]!;
        const card = mkCard({
          id: `${id}:join`,
          kind: "step",
          clause: stage.clause,
          title: stage.joinType,
          subtitle: stage.condition ? `ON ${stage.condition}` : undefined,
          table: stage.output,
          tone: leftTone,
          colTone: stage.output.columns.map((_, j) => (j < leftN ? leftTone : rightTone)),
          from: (i) => {
            const [l, r] = stage.pairs[i] ?? [null, null];
            return [
              ...(l !== null ? rowRef(left, l) : []),
              ...(r !== null ? rowRef(right ?? null, r) : []),
            ];
          },
        });
        card.rows.forEach((row, i) => {
          const [l, r] = stage.pairs[i] ?? [null, null];
          if (l === null || r === null) row.unmatched = true;
        });
        // Rows an inner join drops are struck out on the table they came from.
        const keepsLeft = /LEFT|FULL/i.test(stage.joinType);
        const keepsRight = /RIGHT|FULL/i.test(stage.joinType);
        const drop = (src: FlowCard | null | undefined, idx: number[]) => {
          if (!src) return;
          for (const i of idx) {
            const row = src.rows[i];
            if (row) {
              row.outBy = id;
              row.verdict = { by: id, pass: false, label: "no match", text: stage.condition };
            }
          }
        };
        if (!keepsLeft) drop(left, stage.unmatchedLeft);
        if (!keepsRight) drop(right, stage.unmatchedRight);
        add(card);
        break;
      }
      case "having": {
        // HAVING judges whole groups. The verdict goes on each group's first row, a rejected group is
        // struck through, and the survivors become a group-level card that SELECT links back to.
        const input = cur;
        if (!input?.isGroup) {
          // No group card to attach to (should not happen): fall back to a plain card.
          add(
            mkCard({
              id: `${id}:having`,
              kind: "step",
              clause: stage.clause,
              title: stage.clause,
              subtitle: stage.condition,
              table: stage.output,
              tone: input?.tone ?? OUTPUT_TONE,
            }),
          );
          break;
        }
        const keptBuckets: number[] = [];
        stage.kept.forEach((k, b) => k && keptBuckets.push(b));
        const seen = new Set<number>();
        for (const row of input.rows) {
          const b = row.bucket ?? 0;
          const pass = !!stage.kept[b];
          if (!pass) row.outBy = id;
          if (!seen.has(b)) {
            seen.add(b);
            row.verdict = {
              by: id,
              pass,
              label: pass ? "✓ kept" : "✗ removed",
              text: stage.condition,
            };
          }
        }
        const card = mkCard({
          id: `${id}:having`,
          kind: "step",
          clause: stage.clause,
          title: stage.clause,
          subtitle: stage.condition,
          table: stage.output,
          tone: input.tone,
          from: (i) =>
            input.rows
              .map((r, j) => (r.bucket === keptBuckets[i] ? j : -1))
              .filter((j) => j >= 0)
              .slice(0, 12)
              .map((j) => ({ card: input.id, row: j })),
        });
        card.isGroup = true;
        card.rows.forEach((r, i) => (r.bucket = keptBuckets[i]));
        add(card);
        break;
      }
      case "where":
      case "distinct":
      case "limit": {
        const input = cur;
        const linkable = !!input && input.total === stage.input.rows.length && !input.isGroup;
        const keptIdx: number[] = [];
        stage.kept.forEach((k, i) => k && keptIdx.push(i));
        const labels =
          stage.kind === "distinct"
            ? { pass: "keep", fail: "duplicate" }
            : stage.kind === "limit"
              ? { pass: "keep", fail: "cut" }
              : { pass: "✓ kept", fail: "✗ removed" };
        if (linkable && input) {
          stage.kept.forEach((k, i) => {
            const row = input.rows[i];
            if (!row) return;
            row.verdict = {
              by: id,
              pass: k,
              label: k ? labels.pass : labels.fail,
              text: stage.condition,
            };
            if (!k) row.outBy = id;
          });
        }
        add(
          mkCard({
            id: `${id}:${stage.kind}`,
            kind: "step",
            clause: stage.clause,
            title: stage.clause,
            subtitle: stage.condition,
            table: stage.output,
            tone: input?.tone ?? OUTPUT_TONE,
            from: (i) => (linkable ? rowRef(input, keptIdx[i] ?? -1) : []),
          }),
        );
        break;
      }
      case "group": {
        const input = cur;
        const linkable = !!input && input.total === stage.input.rows.length && !input.isGroup;
        const order = stage.input.rows.map((_, i) => i);
        order.sort((a, b) => (stage.rowBucket[a] ?? 0) - (stage.rowBucket[b] ?? 0) || a - b);
        const table: VizTable = {
          columns: stage.input.columns,
          rows: order.map((i) => stage.input.rows[i]!),
          truncated: stage.input.truncated,
        };
        const card = mkCard({
          id: `${id}:group`,
          kind: "step",
          clause: stage.clause,
          title: stage.implicit
            ? "All rows, one group"
            : `Grouped by ${stage.keyLabels.join(", ")}`,
          table,
          tone: input?.tone ?? OUTPUT_TONE,
          from: (i) => (linkable ? rowRef(input, order[i] ?? -1) : []),
        });
        card.isGroup = true;
        let last = -1;
        card.rows.forEach((row, i) => {
          const b = stage.rowBucket[order[i]!] ?? 0;
          row.bucket = b;
          if (b !== last) {
            const info = stage.buckets[b];
            row.groupHeader = stage.implicit
              ? `all rows (${info?.size ?? "?"})`
              : `${stage.keyLabels.join(", ")} = ${(info?.key ?? []).map(fmt).join(", ")} · ${info?.size ?? "?"} ${info?.size === 1 ? "row" : "rows"}`;
            last = b;
          }
        });
        add(card);
        break;
      }
      case "select": {
        const input = cur;
        const grouped = stage.grouped && !!input?.isGroup;
        const linkable = !!input && (grouped || input.total === stage.input.rows.length);
        const card = mkCard({
          id: `${id}:select`,
          kind: "step",
          clause: stage.clause,
          title: stage.clause,
          table: stage.output,
          tone: input?.tone ?? OUTPUT_TONE,
          aggregateColumns: stage.aggregateColumns,
          from: (i) => {
            // No FROM: the value comes from an inner query, so link to that.
            if (!input) return sideCard ? rowRef(sideCard, 0) : [];
            if (!linkable) return [];
            const src = stage.rowSource[i];
            if (src === undefined) return [];
            if (grouped)
              return input.rows
                .map((r, j) => (r.bucket === src ? j : -1))
                .filter((j) => j >= 0)
                .slice(0, 12)
                .map((j) => ({ card: input.id, row: j }));
            return rowRef(input, src);
          },
        });
        if (stage.partitions) card.rows.forEach((r, i) => (r.bucket = stage.partitions![i]));
        add(card);
        break;
      }
      case "order": {
        const input = cur;
        const linkable = !!input && input.total === stage.input.rows.length && !input.isGroup;
        add(
          mkCard({
            id: `${id}:order`,
            kind: "step",
            clause: stage.clause,
            title: stage.clause,
            subtitle: stage.terms ? `sorted by ${stage.terms}` : undefined,
            table: stage.output,
            tone: input?.tone ?? OUTPUT_TONE,
            from: (i) => (linkable ? rowRef(input, stage.perm[i] ?? -1) : []),
          }),
        );
        break;
      }
    }
    steps.push(step);
  }

  const finalCard = [...steps].reverse().find((s) => s.cardId)?.cardId ?? null;
  return { inputs, cards, steps, finalId: finalCard };
}

/* ───────────── what is on screen right now ───────────── */

export interface ViewRow extends Omit<FlowRow, "outBy" | "verdict"> {
  out: boolean;
  verdict?: RowVerdict;
}

export interface ViewCard extends Omit<FlowCard, "rows"> {
  rows: ViewRow[];
  /** An input table that a visible clause reads. */
  used: boolean;
  final: boolean;
}

export interface FlowView {
  inputs: ViewCard[];
  cards: ViewCard[];
  steps: FlowStep[];
}

/**
 * Resolve the flow for the first `shown` steps (null = all). Rows only show as rejected, and verdicts
 * only appear, once the step that caused them is visible, which is what lets "replay" tell the story.
 */
export function resolveFlow(flow: Flow, shown: number | null = null): FlowView {
  const steps = shown === null ? flow.steps : flow.steps.slice(0, Math.max(0, shown));
  const visible = new Set(steps.map((s) => s.id));
  const used = new Set(steps.flatMap((s) => s.uses));
  const view = (c: FlowCard): ViewCard => ({
    ...c,
    used: used.has(c.id),
    final: c.id === flow.finalId,
    rows: c.rows.map(({ outBy, verdict, ...row }) => ({
      ...row,
      out: outBy !== undefined && visible.has(outBy),
      verdict: verdict && visible.has(verdict.by) ? verdict : undefined,
    })),
  });
  const shownCards = new Set(steps.map((s) => s.cardId).filter((x): x is string => !!x));
  return {
    inputs: flow.inputs.map(view),
    cards: flow.cards.filter((c) => shownCards.has(c.id)).map(view),
    steps,
  };
}

/** Two flows with the same key draw the same picture, so the canvas can keep animating undisturbed. */
export function flowKey(f: Flow): string {
  const rows = (c: FlowCard) =>
    c.rows
      .map(
        (r) =>
          `${r.from.map((x) => `${x.card}.${x.row}`).join("+")}|${r.outBy ?? ""}|${r.unmatched ? "u" : ""}|${r.verdict?.label ?? ""}|${r.bucket ?? ""}`,
      )
      .join(",");
  return [
    f.inputs.map((c) => c.sig).join("§"),
    f.steps.map((s) => `${s.id}:${s.clause}:${s.explanation}`).join("§"),
    f.cards.map((c) => `${c.id}:${c.sig}:${rows(c)}`).join("§"),
    f.finalId,
  ].join("¶");
}
