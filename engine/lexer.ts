/**
 * A small, loss-less SQLite lexer. Every token keeps its exact source offsets, which lets the
 * statement guard, the clause parser and the editor highlighting all agree on positions.
 */
export type TokenType =
  | "word" // keywords and bare identifiers
  | "quoted" // "ident", `ident`, [ident]
  | "string" // 'text'
  | "number"
  | "op" // operators, incl. multi-char (<=, ||, ...)
  | "punct" // ( ) , ; .
  | "param" // ?, :name, @name, $name
  | "comment"
  | "ws"
  | "unknown";

export interface Token {
  type: TokenType;
  value: string;
  /** Upper-cased value for words; identical to value for other types. */
  upper: string;
  start: number;
  end: number;
}

const MULTI_OPS = ["<<", ">>", "<=", ">=", "<>", "!=", "==", "||", "->>", "->"];

export interface LexResult {
  tokens: Token[];
  /** Set when a string, quoted identifier or block comment is never closed. */
  unterminated?: { kind: "string" | "identifier" | "comment"; start: number };
}

export function lex(sql: string): LexResult {
  const tokens: Token[] = [];
  let i = 0;
  const n = sql.length;
  let unterminated: LexResult["unterminated"];
  const push = (type: TokenType, start: number, end: number) => {
    const value = sql.slice(start, end);
    tokens.push({ type, value, upper: type === "word" ? value.toUpperCase() : value, start, end });
  };

  while (i < n) {
    const c = sql[i]!;
    const start = i;
    if (/\s/.test(c)) {
      while (i < n && /\s/.test(sql[i]!)) i++;
      push("ws", start, i);
    } else if (c === "-" && sql[i + 1] === "-") {
      while (i < n && sql[i] !== "\n") i++;
      push("comment", start, i);
    } else if (c === "/" && sql[i + 1] === "*") {
      const close = sql.indexOf("*/", i + 2);
      if (close === -1) {
        unterminated ??= { kind: "comment", start };
        i = n;
      } else i = close + 2;
      push("comment", start, i);
    } else if (c === "'" || c === '"' || c === "`") {
      i++;
      let closed = false;
      while (i < n) {
        if (sql[i] === c) {
          if (sql[i + 1] === c) {
            i += 2;
            continue;
          }
          i++;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) unterminated ??= { kind: c === "'" ? "string" : "identifier", start };
      push(c === "'" ? "string" : "quoted", start, i);
    } else if (c === "[") {
      const close = sql.indexOf("]", i + 1);
      if (close === -1) {
        unterminated ??= { kind: "identifier", start };
        i = n;
      } else i = close + 1;
      push("quoted", start, i);
    } else if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(sql[i + 1] ?? ""))) {
      if (c === "0" && /[xX]/.test(sql[i + 1] ?? "")) {
        i += 2;
        while (i < n && /[0-9a-fA-F]/.test(sql[i]!)) i++;
      } else {
        while (i < n && /[0-9_]/.test(sql[i]!)) i++;
        if (sql[i] === ".") {
          i++;
          while (i < n && /[0-9]/.test(sql[i]!)) i++;
        }
        if (/[eE]/.test(sql[i] ?? "") && /[0-9+-]/.test(sql[i + 1] ?? "")) {
          i += 2;
          while (i < n && /[0-9]/.test(sql[i]!)) i++;
        }
      }
      push("number", start, i);
    } else if (/[A-Za-z_\u0080-￿]/.test(c)) {
      while (i < n && /[A-Za-z0-9_$\u0080-￿]/.test(sql[i]!)) i++;
      push("word", start, i);
    } else if (
      c === "?" ||
      ((c === ":" || c === "@" || c === "$") && /[A-Za-z_]/.test(sql[i + 1] ?? ""))
    ) {
      i++;
      while (i < n && /[A-Za-z0-9_]/.test(sql[i]!)) i++;
      push("param", start, i);
    } else if ("(),;.".includes(c)) {
      i++;
      push("punct", start, i);
    } else {
      const op = MULTI_OPS.find((o) => sql.startsWith(o, i));
      if (op) i += op.length;
      else if ("+-*/%<>=!~&|".includes(c)) i++;
      else {
        i++;
        push("unknown", start, i);
        continue;
      }
      push("op", start, i);
    }
  }
  return { tokens, unterminated };
}

/** Tokens without whitespace and comments. */
export function significant(tokens: Token[]): Token[] {
  return tokens.filter((t) => t.type !== "ws" && t.type !== "comment");
}

/** Unquote an identifier token ("a""b" -> a"b, [x] -> x). */
export function identName(t: Token): string {
  if (t.type !== "quoted") return t.value;
  const q = t.value[0];
  if (q === "[") return t.value.slice(1, -1);
  return t.value
    .slice(1, -1)
    .split(q + q!)
    .join(q!);
}

export function isIdent(t: Token | undefined): boolean {
  return !!t && (t.type === "quoted" || (t.type === "word" && !RESERVED.has(t.upper)));
}

/** Keywords that can never be bare identifiers / aliases in the positions we care about. */
export const RESERVED = new Set([
  "ALL",
  "AND",
  "AS",
  "ASC",
  "BETWEEN",
  "BY",
  "CASE",
  "CAST",
  "COLLATE",
  "CROSS",
  "CURRENT_DATE",
  "CURRENT_TIME",
  "CURRENT_TIMESTAMP",
  "DESC",
  "DISTINCT",
  "ELSE",
  "END",
  "ESCAPE",
  "EXCEPT",
  "EXISTS",
  "FILTER",
  "FROM",
  "FULL",
  "GLOB",
  "GROUP",
  "HAVING",
  "IN",
  "INNER",
  "INTERSECT",
  "IS",
  "ISNULL",
  "JOIN",
  "LEFT",
  "LIKE",
  "LIMIT",
  "MATCH",
  "NATURAL",
  "NOT",
  "NOTNULL",
  "NULL",
  "OFFSET",
  "ON",
  "OR",
  "ORDER",
  "OUTER",
  "OVER",
  "REGEXP",
  "RIGHT",
  "SELECT",
  "THEN",
  "UNION",
  "USING",
  "VALUES",
  "WHEN",
  "WHERE",
  "WINDOW",
  "WITH",
]);
