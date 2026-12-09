/**
 * Stage computation: turns one SELECT into a sequence of intermediate tables, in SQL's logical
 * order (FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT).
 *
 * Each stage is produced by a *derived query* built from the learner's own clause text, so every
 * expression is evaluated by SQLite itself. Rows are matched between stages by value (multiset),
 * which is exact for display purposes: identical rows are indistinguishable anyway.
 */
import type { Executor, ResultSet, SqlValue } from "@/engine/types";
import { rowKey } from "@/engine/validator";
import {
  findCalls,
  findSubqueries,
  parseQuery,
  splitCompound,
  substituteAliases,
  type CompoundQuery,
  type ParsedQuery,
} from "./clauses";
import type {
  FilterStage,
  GroupStage,
  JoinStage,
  OrderStage,
  SelectStage,
  Stage,
  TableStage,
  Viz,
  VizTable,
} from "./types";

export interface ComputeOptions {
  maxRows: number;
  /** The real result of the query, if already computed. */
  final?: ResultSet;
}

const qi = (s: string) => `"${s.replace(/"/g, '""')}"`;
const plural = (n: number, w: string, pl = w + "s") => `${n.toLocaleString()} ${n === 1 ? w : pl}`;
const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const clip = (s: string, n = 80) =>
  squash(s).length > n ? squash(s).slice(0, n - 1) + "…" : squash(s);

class Unsupported extends Error {}

/** Consuming multiset match: for each target row, the index of an equal, not-yet-used source row (or -1). */
export function matchConsuming(source: SqlValue[][], target: SqlValue[][]): number[] {
  const pools = new Map<string, number[]>();
  source.forEach((r, i) => {
    const k = rowKey(r);
    const p = pools.get(k);
    if (p) p.push(i);
    else pools.set(k, [i]);
  });
  return target.map((r) => pools.get(rowKey(r))?.shift() ?? -1);
}

/** Non-consuming lookup: index of the first equal source row (or -1). */
function indexByContent(source: SqlValue[][]): (row: SqlValue[]) => number {
  const m = new Map<string, number>();
  source.forEach((r, i) => {
    const k = rowKey(r);
    if (!m.has(k)) m.set(k, i);
  });
  return (row) => m.get(rowKey(row)) ?? -1;
}

const truthy = (v: SqlValue) => v !== null && v !== 0 && v !== "0";

function describeOrder(terms: string[]): string {
  return terms
    .map((t) => {
      const m = squash(t).match(/^(.*?)(?:\s+(ASC|DESC))?(?:\s+NULLS\s+(FIRST|LAST))?$/i);
      const expr = m?.[1] ?? t;
      const dir = m?.[2]?.toUpperCase() === "DESC" ? "descending" : "ascending";
      return `${clip(expr, 40)} (${dir})`;
    })
    .join(", then ");
}

export function computeStages(sql: string, exec: Executor, opts: ComputeOptions): Viz {
  const compound = splitCompound(sql);
  if (compound) {
    try {
      return { supported: true, stages: buildCompound(sql, compound, exec, opts) };
    } catch (e) {
      const msg =
        e instanceof Unsupported
          ? e.message
          : `Step-by-step view isn't available for this query (${(e as Error).message}).`;
      return { supported: false, reason: msg };
    }
  }
  const parsed = parseQuery(sql);
  if (!parsed.ok)
    return {
      supported: false,
      reason: `Step-by-step view isn't available because ${parsed.reason}.`,
    };
  try {
    return { supported: true, stages: build(parsed.query, exec, opts) };
  } catch (e) {
    if (e instanceof Unsupported) return { supported: false, reason: e.message };
    return {
      supported: false,
      reason: `Step-by-step view isn't available for this query (${(e as Error).message.replace(/^Error:\s*/, "")}).`,
    };
  }
}

function build(q: ParsedQuery, exec: Executor, opts: ComputeOptions): Stage[] {
  const cap = opts.maxRows;
  const sql = q.sql;
  const T = (text: string): VizTable => {
    const r = exec.query(text, cap);
    return { columns: r.columns, rows: r.rows, truncated: r.truncated };
  };
  const stages: Stage[] = [];
  let sid = 0;
  const id = () => `s${sid++}`;
  const pre = q.with ? q.with.text + " " : "";
  const items = q.select.items;
  const listText = q.select.listText;

  // ---- WITH --------------------------------------------------------------------------------
  for (const cte of q.with?.ctes ?? []) {
    const table = T(`${pre}SELECT * FROM ${qi(cte.name)}`);
    stages.push({
      id: id(),
      kind: "cte",
      clause: "WITH",
      name: cte.name,
      range: cte.range,
      table,
      explanation: `The named query "${cte.name}" runs first and produces ${plural(table.rows.length, "row")} that the rest of the query can use like a table.`,
    } satisfies TableStage);
  }

  // ---- FROM / JOIN -------------------------------------------------------------------------
  let current: VizTable | null = null;
  let srcSelect = "";
  let fromSql = "";
  let approximate = false;

  if (q.from) {
    const segs = q.from.segments;
    fromSql = ` FROM ${q.from.text}`;
    const canQualify = segs.every((s) => s.alias);
    if (!canQualify && segs.length > 1)
      throw new Unsupported(
        "Step-by-step view needs every joined subquery to have a name (add AS name after it).",
      );
    const segCols = canQualify
      ? segs.map((s) => T(`${pre}SELECT ${qi(s.alias!)}.* FROM ${q.from!.text} LIMIT 0`).columns)
      : [T(`${pre}SELECT *${fromSql} LIMIT 0`).columns];
    const multi = segs.length > 1;
    const label = (segIdx: number, col: string) => (multi ? `${segs[segIdx]!.alias}.${col}` : col);

    const s0 = segs[0]!;
    const first = T(`${pre}SELECT * FROM ${s0.sourceText}`);
    const sourceName = s0.isSubquery
      ? s0.alias
        ? `subquery "${s0.alias}"`
        : "a subquery"
      : `the ${s0.tableName} table`;
    stages.push({
      id: id(),
      kind: "source",
      clause: "FROM",
      name: s0.alias ?? s0.tableName,
      range: [q.from.range[0], s0.range[1]],
      table: { ...first, columns: first.columns.map((c) => label(0, c)) },
      explanation: `FROM starts with ${sourceName}: ${plural(first.rows.length, "row")}${first.truncated ? "+" : ""}, ${plural(first.columns.length, "column")}.`,
    } satisfies TableStage);
    current = { ...first, columns: first.columns.map((c) => label(0, c)) };
    approximate ||= first.truncated;

    for (let i = 1; i < segs.length; i++) {
      const seg = segs[i]!;
      const right = T(`${pre}SELECT * FROM ${seg.sourceText}`);
      const colsSql = segs
        .slice(0, i + 1)
        .map((s) => `${qi(s.alias!)}.*`)
        .join(", ");
      const joined = T(`${pre}SELECT ${colsSql} FROM ${sql.slice(q.from.body[0], seg.range[1])}`);
      const leftWidth = segCols.slice(0, i).reduce((a, c) => a + c.length, 0);
      const findLeft = indexByContent(current.rows);
      const findRight = indexByContent(right.rows);
      const isLeftJoin = /LEFT|FULL/.test(seg.joinType);
      const isRightJoin = /RIGHT|FULL/.test(seg.joinType);
      const pairs: Array<[number | null, number | null]> = joined.rows.map((r) => {
        const lp = r.slice(0, leftWidth);
        const rp = r.slice(leftWidth);
        const l = isRightJoin && lp.every((v) => v === null) ? null : findLeft(lp);
        const rr = isLeftJoin && rp.every((v) => v === null) ? null : findRight(rp);
        return [l === -1 ? null : l, rr === -1 ? null : rr];
      });
      const usedL = new Set(pairs.map((p) => p[0]));
      const usedR = new Set(pairs.map((p) => p[1]));
      const unmatchedLeft = current.rows
        .map((_, k) => k)
        .filter((k) => !usedL.has(k) || pairs.some((p) => p[0] === k && p[1] === null));
      const unmatchedRight = right.rows.map((_, k) => k).filter((k) => !usedR.has(k));
      const rightLabel = seg.isSubquery
        ? (seg.alias ?? "subquery")
        : seg.alias && seg.alias !== seg.tableName
          ? `${seg.tableName} ${seg.alias}`
          : seg.tableName!;
      const leftLabel =
        i === 1
          ? s0.alias && s0.alias !== s0.tableName
            ? `${s0.tableName} ${s0.alias}`
            : (s0.alias ?? "left")
          : "joined rows so far";
      const kind = seg.joinType === "," ? "CROSS JOIN" : seg.joinType;
      const cond = seg.on
        ? clip(seg.on)
        : seg.using
          ? `the ${clip(seg.using)} values are equal`
          : undefined;
      let explanation: string;
      if (kind.includes("CROSS") || (!seg.on && !seg.using && !kind.includes("NATURAL")))
        explanation = `${kind} paired every row on the left with every row on the right: ${current.rows.length} × ${right.rows.length} = ${plural(joined.rows.length, "row")}.`;
      else if (isLeftJoin && !isRightJoin)
        explanation = `LEFT JOIN matched rows where ${cond ?? "the shared columns are equal"}. ${unmatchedLeft.length ? `${plural(unmatchedLeft.length, "left row")} found no partner and ${unmatchedLeft.length === 1 ? "was" : "were"} kept with NULLs.` : "Every left row found a partner."}`;
      else
        explanation = `${kind.replace("INNER JOIN", "JOIN")} kept only pairs where ${cond ?? "the shared columns are equal"}: ${plural(joined.rows.length, "row")}.${unmatchedLeft.length ? ` ${plural(unmatchedLeft.length, "left row")} had no match and ${unmatchedLeft.length === 1 ? "was" : "were"} dropped.` : ""}`;
      const output: VizTable = {
        ...joined,
        columns: segs.slice(0, i + 1).flatMap((_, k) => segCols[k]!.map((c) => label(k, c))),
      };
      stages.push({
        id: id(),
        kind: "join",
        clause: kind,
        range: seg.range,
        joinType: kind,
        condition: seg.on ?? seg.using,
        left: current,
        leftLabel,
        right: { ...right, columns: right.columns.map((c) => label(i, c)) },
        rightLabel,
        output,
        pairs,
        unmatchedLeft,
        unmatchedRight,
        explanation,
      } satisfies JoinStage);
      current = output;
      approximate ||= joined.truncated || right.truncated;
    }
    srcSelect = canQualify ? segs.map((s) => `${qi(s.alias!)}.*`).join(", ") : "*";
  }

  // ---- Subqueries (shown before the clause that uses them) ---------------------------------
  const pushSubqueries = (range: [number, number] | undefined, where: string) => {
    if (!range) return;
    for (const sq of findSubqueries(sql, range)) {
      let table: VizTable | null = null;
      try {
        table = T(`${pre}${sq.text}`);
      } catch {
        table = null;
      }
      if (table) {
        const vals = table.rows
          .slice(0, 5)
          .map((r) => (r.length === 1 ? String(r[0]) : `(${r.join(", ")})`));
        stages.push({
          id: id(),
          kind: "subquery",
          clause: "SUBQUERY",
          range: sq.range,
          table,
          explanation: `The inner query in ${where} runs on its own first and returns ${plural(table.rows.length, "row")}${vals.length ? `: ${vals.join(", ")}${table.rows.length > 5 ? ", …" : ""}` : ""}.`,
        } satisfies TableStage);
      } else {
        stages.push({
          id: id(),
          kind: "subquery",
          clause: "SUBQUERY",
          range: sq.range,
          table: { columns: [], rows: [], truncated: false },
          explanation: `The inner query in ${where} is correlated: it refers to the outer row, so SQLite re-runs it once for every row.`,
        } satisfies TableStage);
      }
    }
  };

  // ---- WHERE -------------------------------------------------------------------------------
  const whereSql = q.where ? ` WHERE ${q.where.text}` : "";
  if (q.where && current) {
    pushSubqueries(q.where.body, "WHERE");
    const W = T(`${pre}SELECT ${srcSelect}${fromSql}${whereSql}`);
    const idx = matchConsuming(current.rows, W.rows);
    const kept = current.rows.map(() => false);
    for (const k of idx) if (k >= 0) kept[k] = true;
    const keptCount = W.rows.length;
    const total = current.rows.length;
    const cond = clip(q.where.text);
    stages.push({
      id: id(),
      kind: "where",
      clause: "WHERE",
      range: q.where.range,
      input: current,
      kept,
      output: { ...W, columns: current.columns },
      condition: q.where.text,
      keptCount,
      totalCount: total,
      explanation:
        keptCount === total
          ? `WHERE checked ${cond} on all ${plural(total, "row")}, and every one passed.`
          : keptCount === 0
            ? `WHERE checked ${cond}, and no row passed, so the result will be empty.`
            : `WHERE kept ${keptCount} of ${plural(total, "row")}: only rows where ${cond} is true.`,
      note: /=\s*NULL\b|<>\s*NULL\b|!=\s*NULL\b/i.test(q.where.text)
        ? "Tip: comparing with = NULL is never true. Use IS NULL / IS NOT NULL."
        : undefined,
    } satisfies FilterStage);
    current = { ...W, columns: current.columns };
    approximate ||= W.truncated;
  }

  // ---- Aggregation analysis ----------------------------------------------------------------
  const itemCalls = items.map((it) => (it.star ? [] : findCalls(it.expr)));
  const havingCalls = q.having ? findCalls(q.having.text) : [];
  const hasAgg =
    itemCalls.some((c) => c.some((x) => !x.window)) || havingCalls.some((x) => !x.window);
  const grouped = !!q.groupBy || hasAgg;
  const groupTerms = q.groupBy ? q.groupBy.terms.map((t) => substituteAliases(t, items, true)) : [];
  const groupSql = q.groupBy ? ` GROUP BY ${groupTerms.join(", ")}` : "";
  const havingSub = q.having ? substituteAliases(q.having.text, items, false) : "";
  const havingSql = q.having ? ` HAVING ${havingSub}` : "";

  if (q.select.range) pushSubqueries(q.select.listRange, "SELECT");

  // Map select items to output column positions (stars expand to many columns).
  const itemWidths = items.map((it) =>
    it.star ? T(`${pre}SELECT ${it.expr}${fromSql} LIMIT 0`).columns.length : 1,
  );
  const colFlags = (pred: (calls: ReturnType<typeof findCalls>) => boolean) => {
    const out: number[] = [];
    let pos = 0;
    items.forEach((_, k) => {
      if (pred(itemCalls[k]!)) out.push(pos);
      pos += itemWidths[k]!;
    });
    return out;
  };
  const aggregateColumns = colFlags((c) => c.some((x) => !x.window));
  const windowColumns = colFlags((c) => c.some((x) => x.window));

  let selectOutput: VizTable;
  if (grouped) {
    // ---- GROUP BY ---------------------------------------------------------------------------
    const input = current ?? { columns: [], rows: [[]], truncated: false };
    let rowBucket: number[];
    let buckets: { key: SqlValue[]; size: number }[];
    const keyLabels = q.groupBy ? q.groupBy.terms.map((t) => clip(t, 30)) : [];
    const keyCols = groupTerms.map((t, k) => `(${t}) AS __g${k}`).join(", ");
    const bucketOf = new Map<string, number>();
    if (q.groupBy) {
      const G = T(
        `${pre}SELECT ${keyCols}${srcSelect ? ", " + srcSelect : ""}${fromSql}${whereSql}`,
      );
      const kw = groupTerms.length;
      buckets = [];
      const rowsOnly = G.rows.map((r) => r.slice(kw));
      rowBucket = G.rows.map((r) => {
        const key = r.slice(0, kw);
        const k = rowKey(key);
        let b = bucketOf.get(k);
        if (b === undefined) {
          b = buckets.length;
          bucketOf.set(k, b);
          buckets.push({ key, size: 0 });
        }
        buckets[b]!.size++;
        return b;
      });
      // Re-align with the displayed input rows (same multiset; order may differ).
      const align = matchConsuming(rowsOnly, input.rows);
      rowBucket = input.rows.map((_, i) => (align[i]! >= 0 ? rowBucket[align[i]!]! : 0));
    } else {
      rowBucket = input.rows.map(() => 0);
      buckets = [{ key: [], size: input.rows.length }];
      bucketOf.set(rowKey([]), 0);
    }
    const aggNames = [
      ...new Set([...itemCalls.flat(), ...havingCalls].filter((c) => !c.window).map((c) => c.name)),
    ];
    stages.push({
      id: id(),
      kind: "group",
      clause: q.groupBy ? "GROUP BY" : "AGGREGATE",
      range: q.groupBy?.range ?? q.select.range,
      input,
      keyLabels,
      rowBucket,
      buckets,
      implicit: !q.groupBy,
      explanation: q.groupBy
        ? `GROUP BY ${clip(q.groupBy.text, 50)} sorted ${plural(input.rows.length, "row")} into ${plural(buckets.length, "group")}, one per distinct value.`
        : `${aggNames.join(", ")} summarise${aggNames.length === 1 ? "s" : ""} rows, so all ${plural(input.rows.length, "row")} collapse into a single group.`,
    } satisfies GroupStage);

    // ---- HAVING -----------------------------------------------------------------------------
    if (q.having) {
      const aggTexts = [...new Set(havingCalls.filter((c) => !c.window).map((c) => c.text))];
      const parts = [keyCols, ...aggTexts, `CASE WHEN ${havingSub} THEN 1 ELSE 0 END AS __pass`]
        .filter(Boolean)
        .join(", ");
      const H = T(`${pre}SELECT ${parts}${fromSql}${whereSql}${groupSql}`);
      const kw = groupTerms.length;
      const kept = buckets.map(() => false);
      const rows: SqlValue[][] = buckets.map((b) => [...b.key, ...aggTexts.map(() => null)]);
      for (const r of H.rows) {
        const b = bucketOf.get(rowKey(r.slice(0, kw)));
        if (b === undefined) continue;
        rows[b] = r.slice(0, kw + aggTexts.length);
        kept[b] = truthy(r[r.length - 1]!);
      }
      const keptCount = kept.filter(Boolean).length;
      const hTable: VizTable = {
        columns: [...keyLabels, ...aggTexts.map((t) => clip(t, 30))],
        rows,
        truncated: H.truncated,
      };
      stages.push({
        id: id(),
        kind: "having",
        clause: "HAVING",
        range: q.having.range,
        input: hTable,
        kept,
        output: { ...hTable, rows: rows.filter((_, k) => kept[k]) },
        condition: q.having.text,
        keptCount,
        totalCount: buckets.length,
        explanation:
          keptCount === buckets.length
            ? `HAVING checked ${clip(q.having.text)} for each group, and all ${plural(buckets.length, "group")} passed.`
            : `HAVING kept ${keptCount} of ${plural(buckets.length, "group")}: only groups where ${clip(q.having.text)} is true.`,
      } satisfies FilterStage);
    }

    // ---- SELECT (grouped) -------------------------------------------------------------------
    const S = T(
      `${pre}SELECT ${keyCols ? keyCols + ", " : ""}${listText}${fromSql}${whereSql}${groupSql}${havingSql}`,
    );
    const kw = groupTerms.length;
    const output: VizTable = {
      columns: S.columns.slice(kw),
      rows: S.rows.map((r) => r.slice(kw)),
      truncated: S.truncated,
    };
    const rowSource = S.rows.map((r) => (kw ? (bucketOf.get(rowKey(r.slice(0, kw))) ?? -1) : 0));
    const aggList = [
      ...new Set(
        itemCalls
          .flat()
          .filter((c) => !c.window)
          .map((c) => clip(c.text, 30)),
      ),
    ];
    stages.push({
      id: id(),
      kind: "select",
      clause: "SELECT",
      range: q.select.range,
      input,
      output,
      grouped: true,
      rowSource,
      aggregateColumns,
      windowColumns,
      usedInputColumns: [],
      buckets,
      explanation: `SELECT produced one row per group (${plural(output.rows.length, "row")})${aggList.length ? `, computing ${aggList.join(", ")}` : ""}.`,
    } satisfies SelectStage);
    selectOutput = output;
  } else {
    // ---- SELECT (row by row, incl. window functions) ----------------------------------------
    const input = current ?? { columns: [], rows: [[]], truncated: false };
    const width = current ? input.columns.length : 0;
    const winCall = itemCalls.flat().find((c) => c.window);
    const partSql = winCall?.partitionBy
      ? `, (${substituteAliases(winCall.partitionBy, items, false)}) AS __p`
      : "";
    const S = T(
      `${pre}SELECT ${srcSelect ? srcSelect + ", " : ""}${listText}${partSql}${fromSql}${whereSql}`,
    );
    const outEnd = partSql ? S.columns.length - 1 : S.columns.length;
    const output: VizTable = {
      columns: S.columns.slice(width, outEnd),
      rows: S.rows.map((r) => r.slice(width, outEnd)),
      truncated: S.truncated,
    };
    const srcRows = S.rows.map((r) => r.slice(0, width));
    const align = matchConsuming(input.rows, srcRows);
    let partitions: number[] | undefined;
    if (partSql) {
      const pm = new Map<string, number>();
      partitions = S.rows.map((r) => {
        const k = rowKey([r[r.length - 1]!]);
        if (!pm.has(k)) pm.set(k, pm.size);
        return pm.get(k)!;
      });
    }
    const listLower = listText.toLowerCase();
    const usedInputColumns = items.some((it) => it.star)
      ? input.columns.map((_, k) => k)
      : input.columns
          .map((c, k) => ({ k, name: c.split(".").pop()!.toLowerCase() }))
          .filter(({ name }) =>
            new RegExp(`(^|[^a-z0-9_])${name.replace(/[^a-z0-9_]/g, "")}([^a-z0-9_]|$)`).test(
              listLower,
            ),
          )
          .map(({ k }) => k);
    const cols =
      output.columns.length <= 4 ? output.columns.join(", ") : `${output.columns.length} columns`;
    const winNames = [
      ...new Set(
        itemCalls
          .flat()
          .filter((c) => c.window)
          .map((c) => c.name),
      ),
    ];
    stages.push({
      id: id(),
      kind: "select",
      clause: "SELECT",
      range: q.select.range,
      input,
      output,
      grouped: false,
      rowSource: align.map((a, i) => (a >= 0 ? a : i)),
      aggregateColumns,
      windowColumns,
      usedInputColumns,
      partitions,
      explanation: winNames.length
        ? `SELECT picked ${cols} and computed ${winNames.join(", ")} over ${winCall?.partitionBy ? `each ${clip(winCall.partitionBy, 30)} partition` : "the whole result"}. Window functions look at neighbouring rows without merging them.`
        : current
          ? `SELECT picked ${cols} for each of the ${plural(output.rows.length, "row")}.`
          : `SELECT computed ${cols} (no table needed).`,
    } satisfies SelectStage);
    selectOutput = output;
  }
  current = selectOutput;

  // ---- DISTINCT ----------------------------------------------------------------------------
  if (q.select.distinct) {
    const seen = new Set<string>();
    const kept = current.rows.map((r) => {
      const k = rowKey(r);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const keptCount = kept.filter(Boolean).length;
    const output = { ...current, rows: current.rows.filter((_, k) => kept[k]) };
    stages.push({
      id: id(),
      kind: "distinct",
      clause: "DISTINCT",
      range: q.select.range,
      input: current,
      kept,
      output,
      keptCount,
      totalCount: current.rows.length,
      explanation:
        keptCount === current.rows.length
          ? "DISTINCT looked for duplicate rows, and there were none."
          : `DISTINCT removed ${plural(current.rows.length - keptCount, "duplicate row")}, leaving ${plural(keptCount, "unique row")}.`,
    } satisfies FilterStage);
    current = output;
  }

  // ---- ORDER BY ----------------------------------------------------------------------------
  const distinctKw = q.select.distinct ? "DISTINCT " : "";
  if (q.orderBy) {
    const O = T(
      `${pre}SELECT ${distinctKw}${listText}${fromSql}${whereSql}${groupSql}${havingSql} ORDER BY ${q.orderBy.text}`,
    );
    const perm = matchConsuming(current.rows, O.rows).map((p, i) => (p >= 0 ? p : i));
    const output = { ...O, columns: current.columns };
    stages.push({
      id: id(),
      kind: "order",
      clause: "ORDER BY",
      range: q.orderBy.range,
      input: current,
      output,
      perm,
      terms: q.orderBy.text,
      explanation: `ORDER BY sorted the ${plural(O.rows.length, "row")} by ${describeOrder(q.orderBy.terms)}.`,
    } satisfies OrderStage);
    current = output;
  }

  // ---- LIMIT / OFFSET ----------------------------------------------------------------------
  if (q.limit) {
    const lt = q.limit.text;
    let limExpr = lt;
    let offExpr = "0";
    const offM = lt.match(/^([\s\S]*?)\bOFFSET\b([\s\S]*)$/i);
    if (offM) {
      limExpr = offM[1]!;
      offExpr = offM[2]!;
    } else {
      const parts = lt.split(",");
      if (parts.length === 2) {
        offExpr = parts[0]!;
        limExpr = parts[1]!;
      }
    }
    const v = exec.query(`SELECT CAST((${limExpr}) AS INTEGER), CAST((${offExpr}) AS INTEGER)`, 1)
      .rows[0]!;
    const lim = Number(v[0]);
    const off = Math.max(0, Number(v[1]) || 0);
    const kept = current.rows.map((_, i) => i >= off && (lim < 0 || i < off + lim));
    const keptCount = kept.filter(Boolean).length;
    const output = { ...current, rows: current.rows.filter((_, i) => kept[i]) };
    const cut = current.rows.length - keptCount;
    stages.push({
      id: id(),
      kind: "limit",
      clause: "LIMIT",
      range: q.limit.range,
      input: current,
      kept,
      output,
      keptCount,
      totalCount: current.rows.length,
      explanation: `LIMIT kept ${off ? `${plural(keptCount, "row")} after skipping the first ${off}` : `the first ${plural(keptCount, "row")}`}${cut ? ` and cut the remaining ${cut}` : ""}.`,
      note: !q.orderBy ? "Without ORDER BY, which rows come first isn't guaranteed." : undefined,
    } satisfies FilterStage);
    current = output;
  }

  // ---- Verify against the real result ------------------------------------------------------
  const final = opts.final ?? exec.query(sql, cap);
  if (!approximate && !current.truncated && !final.truncated) {
    const a = current.rows.map((r) => rowKey(r)).sort();
    const b = final.rows.map((r) => rowKey(r)).sort();
    if (a.length !== b.length || a.some((k, i) => k !== b[i]))
      throw new Unsupported(
        "Step-by-step view isn't available for this query: the simulator couldn't reproduce SQLite's exact steps, so here is the real result instead.",
      );
  }

  stages.push({
    id: id(),
    kind: "result",
    clause: "RESULT",
    table: {
      columns: final.columns,
      rows: final.rows.slice(0, cap),
      truncated: final.truncated || final.rows.length > cap,
    },
    explanation: `Final result: ${plural(final.rows.length, "row")}${final.truncated ? "+" : ""} × ${plural(final.columns.length, "column")}.`,
  } satisfies TableStage);
  return stages;
}

/** Keep only [from, to) and the WITH prefix of `sql`; blank everything else so offsets still line up. */
function isolate(sql: string, withEnd: number, from: number, to: number): string {
  return sql.slice(0, withEnd) + " ".repeat(from - withEnd) + sql.slice(from, to);
}

/**
 * UNION / UNION ALL / INTERSECT / EXCEPT: step through each part in turn, then show the parts being
 * stacked (and, for UNION, duplicates removed), then any ORDER BY / LIMIT on the combined rows.
 */
function buildCompound(
  sql: string,
  c: CompoundQuery,
  exec: Executor,
  opts: ComputeOptions,
): Stage[] {
  const cap = opts.maxRows;
  const stages: Stage[] = [];
  const partRows: VizTable[] = [];
  c.parts.forEach(([from, to], k) => {
    const text = isolate(sql, c.withEnd, from, to);
    const parsed = parseQuery(text);
    if (!parsed.ok)
      throw new Unsupported(
        `Step-by-step view isn't available because part ${k + 1} of the query can't be read (${parsed.reason}).`,
      );
    const sub = build(parsed.query, exec, { maxRows: cap });
    for (const st of sub) {
      if (k > 0 && st.kind === "cte") continue; // already shown with part 1
      const prefixed = {
        ...st,
        id: `p${k}-${st.id}`,
        clause: st.kind === "result" ? `PART ${k + 1}` : `${k + 1} · ${st.clause}`,
      };
      if (st.kind === "result") {
        partRows.push(st.table);
        stages.push({
          ...(prefixed as TableStage),
          kind: "subquery",
          title: `Part ${k + 1} result`,
          range: [from, to],
          explanation: `Part ${k + 1} produced ${plural(st.table.rows.length, "row")}.`,
        });
      } else stages.push(prefixed);
    }
  });

  // Stack the parts. Column names come from the first part, as in SQL.
  const columns = partRows[0]!.columns;
  const stacked: VizTable = {
    columns,
    rows: partRows.flatMap((t) => t.rows),
    truncated: partRows.some((t) => t.truncated),
  };
  const bands = partRows.flatMap((t, k) => t.rows.map(() => k));
  const words = [...new Set(c.ops.map((o) => o.word))];
  const opRange: [number, number] = [c.ops[0]!.range[0], c.ops[c.ops.length - 1]!.range[1]];
  const counts = partRows.map((t) => t.rows.length).join(" + ");
  stages.push({
    id: "union",
    kind: "union",
    clause: words.join(" / "),
    title: `Parts stacked (${words.join(", ")})`,
    range: opRange,
    table: stacked,
    bands,
    explanation: `${words.join(" / ")} stacks the parts on top of each other: ${counts} = ${plural(stacked.rows.length, "row")}. Column names come from part 1.`,
  } satisfies TableStage);

  const final = opts.final ?? exec.query(sql, cap);
  const combined = c.tail ? exec.query(isolate(sql, 0, 0, c.tail[0]), cap) : final;
  if (!words.every((w) => w === "UNION ALL")) {
    // UNION removes duplicates (INTERSECT / EXCEPT keep only some rows): mark what survives.
    const match = matchConsuming(stacked.rows, combined.rows);
    const kept = stacked.rows.map(() => false);
    for (const m of match) if (m >= 0) kept[m] = true;
    const keptCount = kept.filter(Boolean).length;
    stages.push({
      id: "union-dedupe",
      kind: "distinct",
      clause: words.filter((w) => w !== "UNION ALL").join(" / "),
      range: opRange,
      input: stacked,
      kept,
      output: {
        columns: combined.columns,
        rows: combined.rows.slice(0, cap),
        truncated: combined.truncated,
      },
      keptCount,
      totalCount: stacked.rows.length,
      explanation: words.includes("UNION")
        ? `UNION (without ALL) removes duplicate rows: kept ${keptCount} of ${plural(stacked.rows.length, "row")}.`
        : `${words.join(" / ")} kept ${keptCount} of ${plural(stacked.rows.length, "row")}.`,
    } satisfies FilterStage);
  }
  if (c.tail) {
    stages.push({
      id: "tail",
      kind: "subquery",
      clause: squash(sql.slice(c.tail[0], c.tail[1]))
        .split(" ")
        .slice(0, 2)
        .join(" ")
        .toUpperCase(),
      title: "Sorted / limited",
      range: c.tail,
      table: { columns: final.columns, rows: final.rows.slice(0, cap), truncated: final.truncated },
      explanation: `${clip(sql.slice(c.tail[0], c.tail[1]), 50)} applies to the combined rows.`,
    } satisfies TableStage);
  }
  stages.push({
    id: "result",
    kind: "result",
    clause: "RESULT",
    table: {
      columns: final.columns,
      rows: final.rows.slice(0, cap),
      truncated: final.truncated || final.rows.length > cap,
    },
    explanation: `Final result: ${plural(final.rows.length, "row")} × ${plural(final.columns.length, "column")}.`,
  } satisfies TableStage);
  return stages;
}
