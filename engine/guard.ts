import { lex, significant } from "./lexer";

export type GuardResult =
  | { ok: true; sql: string }
  | { ok: false; title: string; explanation: string; suggestion?: string };

const BLOCKED: Record<string, string> = {
  INSERT: "adds rows",
  UPDATE: "changes rows",
  DELETE: "removes rows",
  REPLACE: "overwrites rows",
  UPSERT: "changes rows",
  CREATE: "creates tables",
  DROP: "deletes tables",
  ALTER: "changes tables",
  ATTACH: "opens other databases",
  DETACH: "closes databases",
  PRAGMA: "changes database settings",
  VACUUM: "rewrites the database",
  REINDEX: "rebuilds indexes",
  ANALYZE: "collects statistics",
  BEGIN: "starts transactions",
  COMMIT: "commits transactions",
  ROLLBACK: "rolls back transactions",
  SAVEPOINT: "creates savepoints",
  RELEASE: "releases savepoints",
  EXPLAIN: "explains query plans",
};

/** Words that may never appear anywhere at statement level, even after WITH. */
// (REPLACE is deliberately absent: replace() is a string function used in later levels.)
const NEVER = new Set([
  "ATTACH",
  "DETACH",
  "PRAGMA",
  "VACUUM",
  "INSERT",
  "UPDATE",
  "DELETE",
  "DROP",
  "CREATE",
  "ALTER",
]);

export const MAX_QUERY_LENGTH = 10_000;

/**
 * Allow exactly one read-only statement starting with SELECT or WITH. This is a usability layer:
 * the database itself is also opened with `PRAGMA query_only = ON`, so writes fail even if a
 * statement slipped through here.
 */
export function guardStatement(
  raw: string,
  opts: { mode?: "query" | "mutation" } = {},
): GuardResult {
  const mutation = opts.mode === "mutation";
  if (raw.length > MAX_QUERY_LENGTH)
    return {
      ok: false,
      title: "That query is very long",
      explanation: `Queries are limited to ${MAX_QUERY_LENGTH.toLocaleString()} characters.`,
      suggestion: "Trim it down; every problem can be solved in a few lines.",
    };
  const { tokens } = lex(raw);
  const sig = significant(tokens);
  if (sig.length === 0)
    return {
      ok: false,
      title: "The editor is empty",
      explanation: "There is no query to run yet.",
      suggestion: "Start with SELECT, for example: SELECT * FROM Products;",
    };

  // Allow a single trailing semicolon (and anything after it only if it is whitespace/comments).
  let body = sig;
  const semi = sig.findIndex((t) => t.value === ";");
  if (semi !== -1) {
    if (sig.slice(semi + 1).some((t) => t.value !== ";"))
      return {
        ok: false,
        title: "Only one query at a time",
        explanation: "The editor contains more than one statement (separated by ;).",
        suggestion: "Keep a single SELECT query and remove the rest.",
      };
    body = sig.slice(0, semi);
  }
  if (body.length === 0)
    return {
      ok: false,
      title: "The editor is empty",
      explanation: "There is no query before the ;.",
    };

  const first = body[0]!;
  if (mutation) {
    if (first.upper !== "DELETE")
      return {
        ok: false,
        title: "This problem needs a DELETE statement",
        explanation:
          "Here you change the table instead of reading from it, so the statement must start with DELETE.",
        suggestion: "Start with: DELETE FROM Person WHERE ...",
      };
    const badWord = body.slice(1).find((t) => t.type === "word" && NEVER.has(t.upper));
    if (badWord)
      return {
        ok: false,
        title: `${badWord.upper} is not allowed here`,
        explanation:
          "Only a single DELETE statement (with SELECT subqueries if you need them) is allowed.",
      };
    return { ok: true, sql: raw.slice(0, body[body.length - 1]!.end) };
  }
  if (first.upper !== "SELECT" && first.upper !== "WITH" && first.value !== "(") {
    const why = BLOCKED[first.upper];
    return {
      ok: false,
      title: why ? `${first.upper} is not allowed here` : `Queries must start with SELECT`,
      explanation: why
        ? `${first.upper} ${why}. Here the data is read-only: you ask questions with SELECT.`
        : `"${first.value}" is not how a query begins. Every query here starts with SELECT (or WITH for named subqueries).`,
      suggestion: "Rewrite it as a SELECT query, e.g. SELECT * FROM Products;",
    };
  }
  const bad = body.find((t) => t.type === "word" && NEVER.has(t.upper));
  if (bad)
    return {
      ok: false,
      title: `${bad.upper} is not allowed here`,
      explanation: `Only read-only SELECT queries run here, so ${bad.upper} statements are blocked.`,
      suggestion: "Remove that part and keep only the SELECT.",
    };

  const end = body[body.length - 1]!.end;
  return { ok: true, sql: raw.slice(0, end) };
}
