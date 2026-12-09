/**
 * A focused SQLite SELECT parser. It does not build a full expression tree; it finds the top-level
 * clauses, select items and FROM/JOIN segments, keeping exact source ranges. That is everything the
 * stage engine needs to derive per-stage queries from the learner's own text (so their expressions
 * run verbatim) and everything the editor needs to highlight the active clause.
 */
import { identName, isIdent, lex, RESERVED, significant, type Token } from "@/engine/lexer";
import type { Range } from "./types";

export interface Clause {
  /** From the clause keyword to the end of its body. */
  range: Range;
  /** The body only (after the keyword). */
  body: Range;
  text: string;
}

export interface SelectItem {
  range: Range;
  expr: string;
  alias?: string;
  star: boolean;
}

export interface FromSegment {
  /** "FROM", "INNER JOIN", "LEFT JOIN", "CROSS JOIN", "," ... */
  joinType: string;
  /** The source with its alias, e.g. `soldiers s` or `(SELECT ...) AS t`. */
  sourceText: string;
  /** Name usable as a qualifier (alias, or table name when not aliased). */
  alias?: string;
  tableName?: string;
  isSubquery: boolean;
  on?: string;
  using?: string;
  range: Range;
}

export interface ParsedQuery {
  sql: string;
  with?: { range: Range; text: string; ctes: { name: string; range: Range }[] };
  select: {
    range: Range;
    distinct: boolean;
    listText: string;
    listRange: Range;
    items: SelectItem[];
  };
  from?: Clause & { segments: FromSegment[] };
  where?: Clause;
  groupBy?: Clause & { terms: string[] };
  having?: Clause;
  orderBy?: Clause & { terms: string[] };
  limit?: Clause;
}

export type ParseResult = { ok: true; query: ParsedQuery } | { ok: false; reason: string };

function matchParen(toks: Token[], openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < toks.length; i++) {
    if (toks[i]!.value === "(") depth++;
    else if (toks[i]!.value === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Split tokens on depth-0 commas. */
function splitCommas(toks: Token[]): Token[][] {
  const parts: Token[][] = [];
  let cur: Token[] = [];
  let depth = 0;
  for (const t of toks) {
    if (t.value === "(") depth++;
    if (t.value === ")") depth--;
    if (t.value === "," && depth === 0) {
      parts.push(cur);
      cur = [];
    } else cur.push(t);
  }
  parts.push(cur);
  return parts;
}

const textOf = (sql: string, toks: Token[]) =>
  toks.length ? sql.slice(toks[0]!.start, toks[toks.length - 1]!.end) : "";

const CLAUSE_WORDS = new Set(["FROM", "WHERE", "GROUP", "HAVING", "WINDOW", "ORDER", "LIMIT"]);
const JOIN_WORDS = new Set(["NATURAL", "LEFT", "RIGHT", "FULL", "OUTER", "INNER", "CROSS", "JOIN"]);

function parseSelectItem(sql: string, toks: Token[]): SelectItem {
  const range: Range = [toks[0]!.start, toks[toks.length - 1]!.end];
  const last = toks[toks.length - 1]!;
  const prev = toks[toks.length - 2];
  let alias: string | undefined;
  let exprToks = toks;
  if (
    toks.length >= 3 &&
    prev?.upper === "AS" &&
    (last.type === "word" || last.type === "quoted" || last.type === "string")
  ) {
    alias = last.type === "string" ? last.value.slice(1, -1) : identName(last);
    exprToks = toks.slice(0, -2);
  } else if (
    toks.length >= 2 &&
    isIdent(last) &&
    prev &&
    prev.value !== "." &&
    prev.type !== "op" &&
    prev.upper !== "COLLATE" &&
    !(prev.type === "word" && RESERVED.has(prev.upper) && prev.upper !== "END")
  ) {
    alias = identName(last);
    exprToks = toks.slice(0, -1);
  }
  const star =
    exprToks[exprToks.length - 1]?.value === "*" &&
    (exprToks.length === 1 || exprToks[exprToks.length - 2]?.value === ".");
  return { range, expr: textOf(sql, exprToks), alias, star };
}

function parseFrom(sql: string, toks: Token[]): FromSegment[] | string {
  const segs: FromSegment[] = [];
  let i = 0;
  let joinType = "FROM";
  while (i < toks.length) {
    const segStart = toks[i]!.start;
    if (segs.length > 0) {
      // Expect a join operator.
      if (toks[i]!.value === ",") {
        joinType = ",";
        i++;
      } else {
        const words: string[] = [];
        while (i < toks.length && toks[i]!.type === "word" && JOIN_WORDS.has(toks[i]!.upper)) {
          words.push(toks[i]!.upper);
          i++;
          if (words[words.length - 1] === "JOIN") break;
        }
        if (words[words.length - 1] !== "JOIN")
          return `unexpected "${toks[i]?.value ?? "end"}" in FROM`;
        const w = words.filter((x) => x !== "OUTER");
        joinType = w.length === 1 ? "INNER JOIN" : w.join(" ");
      }
    }
    const t = toks[i];
    if (!t) return "FROM ends unexpectedly";
    let isSubquery = false;
    let tableName: string | undefined;
    if (t.value === "(") {
      const close = matchParen(toks, i);
      if (close === -1) return "unbalanced parentheses";
      if (toks[i + 1]?.upper !== "SELECT" && toks[i + 1]?.upper !== "WITH")
        return "parenthesised joins are not supported";
      isSubquery = true;
      i = close + 1;
    } else if (isIdent(t) || t.type === "word") {
      tableName = identName(t);
      i++;
      if (toks[i]?.value === "." && toks[i + 1]) {
        tableName = identName(toks[i + 1]!);
        i += 2;
      }
      if (toks[i]?.value === "(") return "table-valued functions are not supported";
    } else return `unexpected "${t.value}" in FROM`;
    let alias = tableName;
    if (toks[i]?.upper === "AS" && toks[i + 1]) {
      alias = identName(toks[i + 1]!);
      i += 2;
    } else if (isIdent(toks[i]) && !JOIN_WORDS.has(toks[i]!.upper)) {
      alias = identName(toks[i]!);
      i++;
    }
    const sourceEnd = toks[i - 1]!.end;
    const sourceText = sql.slice(t.start, sourceEnd);
    let on: string | undefined;
    let using: string | undefined;
    if (toks[i]?.upper === "ON") {
      const s = i + 1;
      let depth = 0;
      i++;
      while (i < toks.length) {
        const x = toks[i]!;
        if (x.value === "(") depth++;
        if (x.value === ")") depth--;
        if (
          depth === 0 &&
          (x.value === "," || (x.type === "word" && JOIN_WORDS.has(x.upper) && x.upper !== "OUTER"))
        )
          break;
        i++;
      }
      on = textOf(sql, toks.slice(s, i));
    } else if (toks[i]?.upper === "USING" && toks[i + 1]?.value === "(") {
      const close = matchParen(toks, i + 1);
      if (close === -1) return "unbalanced parentheses";
      using = textOf(sql, toks.slice(i + 2, close));
      i = close + 1;
    }
    segs.push({
      joinType,
      sourceText,
      alias,
      tableName,
      isSubquery,
      on,
      using,
      range: [segStart, toks[i - 1]!.end],
    });
  }
  return segs;
}

export function parseQuery(sql: string): ParseResult {
  const { tokens, unterminated } = lex(sql);
  if (unterminated) return { ok: false, reason: "the query has an unclosed quote or comment" };
  let toks = significant(tokens);
  while (toks.length && toks[toks.length - 1]!.value === ";") toks = toks.slice(0, -1);
  if (!toks.length) return { ok: false, reason: "the query is empty" };

  let i = 0;
  let withInfo: ParsedQuery["with"];
  if (toks[0]!.upper === "WITH") {
    i = 1;
    if (toks[i]?.upper === "RECURSIVE") i++;
    const ctes: { name: string; range: Range }[] = [];
    for (;;) {
      const nameTok = toks[i];
      if (!nameTok || !(nameTok.type === "word" || nameTok.type === "quoted"))
        return { ok: false, reason: "could not read the WITH clause" };
      const cteStart = nameTok.start;
      i++;
      if (toks[i]?.value === "(") {
        const c = matchParen(toks, i);
        if (c === -1) return { ok: false, reason: "unbalanced parentheses" };
        i = c + 1;
      }
      if (toks[i]?.upper !== "AS") return { ok: false, reason: "could not read the WITH clause" };
      i++;
      if (toks[i]?.upper === "NOT") i++;
      if (toks[i]?.upper === "MATERIALIZED") i++;
      if (toks[i]?.value !== "(") return { ok: false, reason: "could not read the WITH clause" };
      const close = matchParen(toks, i);
      if (close === -1) return { ok: false, reason: "unbalanced parentheses" };
      ctes.push({ name: identName(nameTok), range: [cteStart, toks[close]!.end] });
      i = close + 1;
      if (toks[i]?.value === ",") {
        i++;
        continue;
      }
      break;
    }
    withInfo = {
      range: [toks[0]!.start, toks[i - 1]!.end],
      text: sql.slice(toks[0]!.start, toks[i - 1]!.end),
      ctes,
    };
  }

  const selTok = toks[i];
  if (!selTok || selTok.upper !== "SELECT")
    return {
      ok: false,
      reason:
        selTok?.upper === "VALUES"
          ? "VALUES lists are not visualised"
          : "the query doesn't start with SELECT",
    };
  i++;
  let distinct = false;
  if (toks[i]?.upper === "DISTINCT") {
    distinct = true;
    i++;
  } else if (toks[i]?.upper === "ALL") i++;
  const listStartIdx = i;

  // Find top-level clause keywords.
  const marks: { word: string; idx: number }[] = [];
  let depth = 0;
  for (let j = i; j < toks.length; j++) {
    const t = toks[j]!;
    if (t.value === "(") depth++;
    else if (t.value === ")") depth--;
    if (depth < 0) return { ok: false, reason: "unbalanced parentheses" };
    if (depth !== 0 || t.type !== "word") continue;
    if (t.upper === "UNION" || t.upper === "INTERSECT" || t.upper === "EXCEPT")
      return {
        ok: false,
        reason: `${t.upper} combines several queries, which the step simulator doesn't show yet`,
      };
    if (CLAUSE_WORDS.has(t.upper)) {
      if ((t.upper === "GROUP" || t.upper === "ORDER") && toks[j + 1]?.upper !== "BY") continue;
      marks.push({ word: t.upper, idx: j });
    }
  }
  if (depth !== 0) return { ok: false, reason: "unbalanced parentheses" };
  const order = ["FROM", "WHERE", "GROUP", "HAVING", "WINDOW", "ORDER", "LIMIT"];
  for (let k = 1; k < marks.length; k++) {
    if (order.indexOf(marks[k]!.word) <= order.indexOf(marks[k - 1]!.word))
      return {
        ok: false,
        reason: `the clauses are out of order (${marks[k - 1]!.word} … ${marks[k]!.word})`,
      };
  }
  if (marks.some((m) => m.word === "WINDOW"))
    return { ok: false, reason: "named WINDOW clauses are not visualised" };

  const listEndIdx = marks.length ? marks[0]!.idx : toks.length;
  const listToks = toks.slice(listStartIdx, listEndIdx);
  if (!listToks.length) return { ok: false, reason: "the SELECT list is empty" };
  const items = splitCommas(listToks).map((p) => {
    if (!p.length) return null;
    return parseSelectItem(sql, p);
  });
  if (items.some((x) => x === null))
    return { ok: false, reason: "the SELECT list has an empty item (extra comma?)" };

  const clause = (k: number): { clause: Clause; bodyToks: Token[] } => {
    const m = marks[k]!;
    const bodyStart = m.word === "GROUP" || m.word === "ORDER" ? m.idx + 2 : m.idx + 1;
    const endIdx = k + 1 < marks.length ? marks[k + 1]!.idx : toks.length;
    const bodyToks = toks.slice(bodyStart, endIdx);
    const kwStart = toks[m.idx]!.start;
    const end = bodyToks.length ? bodyToks[bodyToks.length - 1]!.end : toks[bodyStart - 1]!.end;
    return {
      clause: {
        range: [kwStart, end],
        body: [bodyToks[0]?.start ?? end, end],
        text: textOf(sql, bodyToks),
      },
      bodyToks,
    };
  };

  const query: ParsedQuery = {
    sql,
    with: withInfo,
    select: {
      range: [selTok.start, listToks[listToks.length - 1]!.end],
      distinct,
      listText: textOf(sql, listToks),
      listRange: [listToks[0]!.start, listToks[listToks.length - 1]!.end],
      items: items as SelectItem[],
    },
  };

  for (let k = 0; k < marks.length; k++) {
    const { clause: c, bodyToks } = clause(k);
    if (!bodyToks.length) return { ok: false, reason: `${marks[k]!.word} has nothing after it` };
    switch (marks[k]!.word) {
      case "FROM": {
        const segs = parseFrom(sql, bodyToks);
        if (typeof segs === "string") return { ok: false, reason: segs };
        query.from = { ...c, segments: segs };
        break;
      }
      case "WHERE":
        query.where = c;
        break;
      case "GROUP":
        query.groupBy = { ...c, terms: splitCommas(bodyToks).map((p) => textOf(sql, p)) };
        break;
      case "HAVING":
        query.having = c;
        break;
      case "ORDER":
        query.orderBy = { ...c, terms: splitCommas(bodyToks).map((p) => textOf(sql, p)) };
        break;
      case "LIMIT":
        query.limit = c;
        break;
    }
  }
  return { ok: true, query };
}

/** Find `( SELECT ... )` subqueries inside a range of the SQL text. */
export function findSubqueries(sql: string, range: Range): { text: string; range: Range }[] {
  const toks = significant(lex(sql.slice(range[0], range[1])).tokens);
  const out: { text: string; range: Range }[] = [];
  for (let i = 0; i < toks.length; i++) {
    if (
      toks[i]!.value === "(" &&
      (toks[i + 1]?.upper === "SELECT" || toks[i + 1]?.upper === "WITH")
    ) {
      const close = matchParen(toks, i);
      if (close === -1) break;
      const s = toks[i + 1]!.start + range[0];
      const e = toks[close - 1]!.end + range[0];
      out.push({
        text: sql.slice(s, e),
        range: [toks[i]!.start + range[0], toks[close]!.end + range[0]],
      });
      i = close;
    }
  }
  return out;
}

export const AGGREGATES = new Set([
  "COUNT",
  "SUM",
  "AVG",
  "MIN",
  "MAX",
  "TOTAL",
  "GROUP_CONCAT",
  "STRING_AGG",
]);
export const WINDOW_ONLY = new Set([
  "ROW_NUMBER",
  "RANK",
  "DENSE_RANK",
  "NTILE",
  "LAG",
  "LEAD",
  "FIRST_VALUE",
  "LAST_VALUE",
  "NTH_VALUE",
  "PERCENT_RANK",
  "CUME_DIST",
]);

export interface CallInfo {
  name: string;
  text: string;
  window: boolean;
  /** Raw PARTITION BY expression text, if any. */
  partitionBy?: string;
}

/**
 * Find aggregate and window function calls in an expression, ignoring anything inside nested
 * subqueries. MIN/MAX with several arguments are scalar functions in SQLite and are skipped.
 */
export function findCalls(text: string): CallInfo[] {
  const toks = significant(lex(text).tokens);
  const out: CallInfo[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]!;
    if (t.value === "(" && (toks[i + 1]?.upper === "SELECT" || toks[i + 1]?.upper === "WITH")) {
      const c = matchParen(toks, i);
      if (c === -1) break;
      i = c;
      continue;
    }
    if (t.type !== "word" || toks[i + 1]?.value !== "(") continue;
    const isAgg = AGGREGATES.has(t.upper);
    const isWin = WINDOW_ONLY.has(t.upper);
    if (!isAgg && !isWin) continue;
    const close = matchParen(toks, i + 1);
    if (close === -1) break;
    if (
      (t.upper === "MIN" || t.upper === "MAX") &&
      splitCommas(toks.slice(i + 2, close)).length > 1
    )
      continue;
    let j = close + 1;
    if (toks[j]?.upper === "FILTER" && toks[j + 1]?.value === "(") j = matchParen(toks, j + 1) + 1;
    let window = false;
    let partitionBy: string | undefined;
    let end = close;
    if (toks[j]?.upper === "OVER") {
      window = true;
      if (toks[j + 1]?.value === "(") {
        const oc = matchParen(toks, j + 1);
        end = oc;
        const inner = toks.slice(j + 2, oc);
        const pIdx = inner.findIndex(
          (x, k) => x.upper === "PARTITION" && inner[k + 1]?.upper === "BY",
        );
        if (pIdx !== -1) {
          let stop = inner.findIndex(
            (x, k) => k > pIdx && ["ORDER", "ROWS", "RANGE", "GROUPS"].includes(x.upper),
          );
          if (stop === -1) stop = inner.length;
          partitionBy = textOf(text, inner.slice(pIdx + 2, stop));
        }
      } else end = j + 1;
    } else if (isWin) continue; // window-only function without OVER: SQLite will error anyway
    out.push({ name: t.upper, text: text.slice(t.start, toks[end]!.end), window, partitionBy });
    i = end;
  }
  return out;
}

/**
 * Replace references to select-list aliases (and ordinals, when `ordinals` is set) with the
 * aliased expressions, so a clause can be evaluated outside its original SELECT.
 */
export function substituteAliases(text: string, items: SelectItem[], ordinals: boolean): string {
  const aliases = new Map<string, string>();
  for (const it of items) if (it.alias) aliases.set(it.alias.toLowerCase(), it.expr);
  const trimmed = text.trim();
  if (ordinals && /^\d+$/.test(trimmed)) {
    const it = items[Number(trimmed) - 1];
    if (it && !it.star) return `(${it.expr})`;
  }
  const { tokens } = lex(text);
  let out = "";
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    const prevSig = [...tokens.slice(0, i)]
      .reverse()
      .find((x) => x.type !== "ws" && x.type !== "comment");
    const nextSig = tokens.slice(i + 1).find((x) => x.type !== "ws" && x.type !== "comment");
    const name = t.type === "word" || t.type === "quoted" ? identName(t).toLowerCase() : null;
    if (
      name &&
      aliases.has(name) &&
      prevSig?.value !== "." &&
      nextSig?.value !== "(" &&
      nextSig?.value !== "."
    ) {
      out += `(${aliases.get(name)})`;
    } else out += t.value;
  }
  return out;
}

export interface CompoundQuery {
  /** End offset of the WITH prefix (0 when there is none). */
  withEnd: number;
  parts: Range[];
  /** Operator between part k and k+1, e.g. "UNION ALL", with its source range. */
  ops: { word: string; range: Range }[];
  /** A trailing ORDER BY / LIMIT that applies to the whole compound. */
  tail?: Range;
}

/**
 * Detect a top-level UNION / UNION ALL / INTERSECT / EXCEPT. Returns null for a simple SELECT.
 * Ranges index into the original text, so callers can blank out the rest and keep offsets.
 */
export function splitCompound(sql: string): CompoundQuery | null {
  const { tokens, unterminated } = lex(sql);
  if (unterminated) return null;
  let toks = significant(tokens);
  while (toks.length && toks[toks.length - 1]!.value === ";") toks = toks.slice(0, -1);
  if (!toks.length) return null;
  let i = 0;
  let withEnd = 0;
  if (toks[0]!.upper === "WITH") {
    // Skip CTE definitions: names, optional column lists, AS (...), commas.
    i = 1;
    if (toks[i]?.upper === "RECURSIVE") i++;
    for (;;) {
      i++;
      if (toks[i]?.value === "(") i = matchParen(toks, i) + 1;
      if (toks[i]?.upper !== "AS") return null;
      i++;
      while (toks[i] && toks[i]!.value !== "(") i++;
      const close = matchParen(toks, i);
      if (close <= 0) return null;
      i = close + 1;
      if (toks[i]?.value === ",") {
        i++;
        continue;
      }
      break;
    }
    withEnd = toks[i - 1]!.end;
  }
  const parts: Range[] = [];
  const ops: CompoundQuery["ops"] = [];
  let depth = 0;
  let partStart = toks[i]?.start ?? sql.length;
  let lastPartTok = i;
  for (let j = i; j < toks.length; j++) {
    const t = toks[j]!;
    if (t.value === "(") depth++;
    else if (t.value === ")") depth--;
    if (depth !== 0 || t.type !== "word") continue;
    if (t.upper === "UNION" || t.upper === "INTERSECT" || t.upper === "EXCEPT") {
      parts.push([partStart, toks[j - 1]!.end]);
      const all = toks[j + 1]?.upper === "ALL";
      const endTok = all ? toks[j + 1]! : t;
      ops.push({ word: all ? `${t.upper} ALL` : t.upper, range: [t.start, endTok.end] });
      j = all ? j + 1 : j;
      partStart = toks[j + 1]?.start ?? sql.length;
      lastPartTok = j + 1;
    }
  }
  if (!ops.length) return null;
  // A top-level ORDER BY or LIMIT in the last part belongs to the whole compound.
  let tailIdx = -1;
  depth = 0;
  for (let j = lastPartTok; j < toks.length; j++) {
    const t = toks[j]!;
    if (t.value === "(") depth++;
    else if (t.value === ")") depth--;
    if (
      depth === 0 &&
      ((t.upper === "ORDER" && toks[j + 1]?.upper === "BY") || t.upper === "LIMIT")
    ) {
      tailIdx = j;
      break;
    }
  }
  const end = toks[toks.length - 1]!.end;
  if (tailIdx >= 0) {
    parts.push([partStart, toks[tailIdx - 1]!.end]);
    return { withEnd, parts, ops, tail: [toks[tailIdx]!.start, end] };
  }
  parts.push([partStart, end]);
  return { withEnd, parts, ops };
}
