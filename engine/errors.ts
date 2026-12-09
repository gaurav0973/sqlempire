import { lex } from "./lexer";
import type { FriendlyError, SchemaInfo } from "./types";

export function levenshtein(a: string, b: string): number {
  a = a.toLowerCase();
  b = b.toLowerCase();
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j]!;
      dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length]!;
}

export function closest(word: string, candidates: Iterable<string>): string | undefined {
  let best: string | undefined;
  let bestD = Infinity;
  for (const c of candidates) {
    const d = levenshtein(word, c);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  const limit = Math.max(2, Math.floor(word.length / 3));
  return bestD <= limit ? best : undefined;
}

const KEYWORDS = [
  "SELECT",
  "FROM",
  "WHERE",
  "GROUP",
  "BY",
  "HAVING",
  "ORDER",
  "LIMIT",
  "OFFSET",
  "JOIN",
  "LEFT",
  "INNER",
  "OUTER",
  "CROSS",
  "ON",
  "USING",
  "AS",
  "AND",
  "OR",
  "NOT",
  "NULL",
  "IS",
  "IN",
  "LIKE",
  "BETWEEN",
  "DISTINCT",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "ASC",
  "DESC",
  "WITH",
  "UNION",
  "EXISTS",
  "OVER",
  "PARTITION",
  "COUNT",
  "SUM",
  "AVG",
  "MIN",
  "MAX",
];

const FUNCTIONS = [
  "abs",
  "avg",
  "coalesce",
  "count",
  "date",
  "datetime",
  "group_concat",
  "ifnull",
  "iif",
  "instr",
  "julianday",
  "length",
  "lower",
  "ltrim",
  "max",
  "min",
  "nullif",
  "printf",
  "format",
  "replace",
  "round",
  "rtrim",
  "strftime",
  "substr",
  "substring",
  "sum",
  "total",
  "trim",
  "upper",
  "time",
  "row_number",
  "rank",
  "dense_rank",
  "lag",
  "lead",
  "first_value",
  "last_value",
  "ntile",
  "cast",
  "typeof",
  "unicode",
  "char",
  "hex",
  "concat",
  "concat_ws",
  "string_agg",
  "unixepoch",
];

const MYSQL_ISMS: Record<string, string> = {
  concat: "In SQLite, join text with || : first_name || ' ' || last_name.",
  now: "SQLite has no NOW(). Use date('now') or datetime('now').",
  year: "SQLite has no YEAR(). Use strftime('%Y', some_date).",
  month: "SQLite has no MONTH(). Use strftime('%m', some_date).",
  day: "SQLite has no DAY(). Use strftime('%d', some_date).",
  datediff: "SQLite has no DATEDIFF(). Subtract julianday() values: julianday(b) - julianday(a).",
  date_format: "SQLite has no DATE_FORMAT(). Use strftime(format, date).",
  if: "SQLite uses IIF(condition, a, b) or CASE WHEN ... THEN ... ELSE ... END.",
  isnull: "Use IFNULL(x, fallback) or COALESCE(x, fallback) in SQLite.",
  len: "SQLite calls it LENGTH().",
  left: "SQLite has no LEFT(). Use substr(text, 1, n).",
  right: "SQLite has no RIGHT(). Use substr(text, -n).",
  charindex: "SQLite calls it INSTR(text, search).",
  locate: "SQLite calls it INSTR(text, search).",
  getdate: "Use date('now') in SQLite.",
};

function allColumns(schema: SchemaInfo) {
  const s = new Set<string>();
  for (const t of schema.tables) for (const c of t.columns) s.add(c);
  return s;
}

/** Turn an SQLite error message into something a beginner can act on. */
export function friendlyError(rawMessage: string, sql: string, schema: SchemaInfo): FriendlyError {
  const raw = rawMessage.replace(/^Error:\s*/, "");
  let m: RegExpMatchArray | null;

  if ((m = raw.match(/no such column: (.+)$/i))) {
    const full = m[1]!.trim();
    const [maybeTable, col] = full.includes(".") ? full.split(".", 2) : [undefined, full];
    const colName = col ?? full;
    const cols = allColumns(schema);
    const owners = schema.tables.filter((t) => t.columns.includes(colName)).map((t) => t.name);
    let suggestion: string | undefined;
    if (maybeTable && owners.length)
      suggestion = `"${colName}" exists in ${owners.join(", ")}. Check that "${maybeTable}" is the right table name or alias for it.`;
    else {
      const guess = closest(colName, cols);
      if (guess) suggestion = `Did you mean "${guess}"?`;
      else if (/^[A-Za-z ]+$/.test(colName) && sql.includes(`"${colName}"`))
        suggestion = `Text values need single quotes: '${colName}'. Double quotes mean a column name in SQL.`;
      else suggestion = `Open the schema panel to see the available columns.`;
    }
    return {
      kind: "schema",
      title: `There's no column called "${full}"`,
      explanation: `SQLite couldn't find a column named "${full}" in the tables your query uses.`,
      suggestion,
      raw,
    };
  }

  if ((m = raw.match(/no such table: (.+)$/i))) {
    const name = m[1]!.trim();
    const guess = closest(
      name.replace(/^main\./, ""),
      schema.tables.map((t) => t.name),
    );
    return {
      kind: "schema",
      title: `There's no table called "${name}"`,
      explanation: `This problem's database has these tables: ${schema.tables.map((t) => t.name).join(", ")}.`,
      suggestion: guess ? `Did you mean "${guess}"?` : "Check the table name in the schema panel.",
      raw,
    };
  }

  if ((m = raw.match(/ambiguous column name: (.+)$/i))) {
    const col = m[1]!.trim();
    const owners = schema.tables.filter((t) => t.columns.includes(col)).map((t) => t.name);
    return {
      kind: "schema",
      title: `"${col}" is ambiguous`,
      explanation: `More than one table in your query has a column called "${col}"${owners.length ? ` (${owners.join(", ")})` : ""}, so SQLite doesn't know which one you mean.`,
      suggestion: `Prefix it with the table name or alias, e.g. ${owners[0] ?? "t"}.${col}.`,
      raw,
    };
  }

  if ((m = raw.match(/no such function: (\w+)/i))) {
    const fn = m[1]!;
    const tip = MYSQL_ISMS[fn.toLowerCase()];
    const guess = closest(fn, FUNCTIONS);
    return {
      kind: "schema",
      title: `SQLite doesn't know the function ${fn}()`,
      explanation:
        "Different databases have different built-in functions. This course uses SQLite.",
      suggestion: tip ?? (guess ? `Did you mean ${guess}()?` : undefined),
      raw,
    };
  }

  if (
    /misuse of aggregate/i.test(raw) ||
    /aggregate functions are not allowed in the GROUP BY/i.test(raw)
  ) {
    return {
      kind: "runtime",
      title: "Aggregate used in the wrong place",
      explanation:
        "Aggregates like COUNT, SUM or AVG summarise groups of rows, so they can't be used in WHERE (which looks at one row at a time).",
      suggestion:
        "Filter on aggregates with HAVING after GROUP BY, e.g. GROUP BY x HAVING COUNT(*) > 2.",
      raw,
    };
  }

  if (/a GROUP BY clause is required before HAVING/i.test(raw))
    return {
      kind: "syntax",
      title: "HAVING needs GROUP BY",
      explanation: "HAVING filters groups, so the query has to create groups first.",
      suggestion:
        "Add GROUP BY before HAVING, or use WHERE if you meant to filter individual rows.",
      raw,
    };

  if ((m = raw.match(/sub-select returns (\d+) columns - expected 1/i)))
    return {
      kind: "runtime",
      title: "Subquery returns too many columns",
      explanation: `A subquery used as a single value (or with IN) must return exactly one column, but yours returns ${m[1]}.`,
      suggestion: "Select just one column inside the parentheses.",
      raw,
    };

  if (/ORDER BY term out of range/i.test(raw) || /GROUP BY term out of range/i.test(raw))
    return {
      kind: "runtime",
      title: "Column number out of range",
      explanation:
        "A number in ORDER BY or GROUP BY refers to a position in the SELECT list, and that position doesn't exist.",
      suggestion:
        "Use a column name instead, or a number between 1 and the number of selected columns.",
      raw,
    };

  if ((m = raw.match(/wrong number of arguments to function (\w+)/i)))
    return {
      kind: "runtime",
      title: `Wrong number of arguments for ${m[1]}()`,
      explanation: `${m[1]}() was given too many or too few values inside its parentheses.`,
      suggestion: "Check the commas inside the function call.",
      raw,
    };

  if (/incomplete input/i.test(raw)) {
    const { unterminated } = lex(sql);
    const open = (sql.match(/\(/g) ?? []).length - (sql.match(/\)/g) ?? []).length;
    return {
      kind: "syntax",
      title: "The query ends too early",
      explanation: "SQLite reached the end of your query while still expecting more.",
      suggestion: unterminated
        ? `A ${unterminated.kind === "string" ? "text value (')" : unterminated.kind} is opened but never closed.`
        : open > 0
          ? `You have ${open} unclosed parenthesis "(".`
          : "Check that the last clause is complete (e.g. WHERE needs a condition).",
      raw,
    };
  }

  if ((m = raw.match(/unrecognized token: "?(.+?)"?$/i)))
    return {
      kind: "syntax",
      title: "Unexpected character",
      explanation: `SQLite doesn't understand ${m[1]}.`,
      suggestion: m[1]!.includes("'")
        ? "A text value is missing its closing single quote '."
        : "Remove the stray character. Text values use single quotes: 'like this'.",
      raw,
    };

  if ((m = raw.match(/near "(.+?)": syntax error/i))) {
    const near = m[1]!;
    const upper = near.toUpperCase();
    const kw = closest(upper, KEYWORDS);
    let suggestion: string;
    if (upper === "FROM" && /,\s*FROM/i.test(sql))
      suggestion = "Remove the comma right before FROM.";
    else if (kw && kw !== upper) suggestion = `Did you mean ${kw}?`;
    else if (upper === "WHERE" && /\bGROUP\s+BY\b[\s\S]*\bWHERE\b/i.test(sql))
      suggestion = "WHERE must come before GROUP BY. To filter groups, use HAVING after GROUP BY.";
    else if (upper === "WHERE" && /\bORDER\s+BY\b[\s\S]*\bWHERE\b/i.test(sql))
      suggestion = "WHERE must come before ORDER BY.";
    else if (upper === "ORDER" && /\bLIMIT\b[\s\S]*\bORDER\b/i.test(sql))
      suggestion = "ORDER BY must come before LIMIT.";
    else if (/^[A-Za-z_]\w*$/.test(near))
      suggestion = `Check what comes just before "${near}". Often it's a missing comma between columns or a misspelled keyword.`;
    else suggestion = `Look closely at the part of your query around "${near}".`;
    return {
      kind: "syntax",
      title: `Syntax error near "${near}"`,
      explanation:
        "SQLite couldn't understand the query at that point. Clause order is: SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT.",
      suggestion,
      raw,
    };
  }

  if (/attempt to write a readonly database/i.test(raw))
    return {
      kind: "blocked",
      title: "The data is read-only",
      explanation: "Queries here can only read data.",
      suggestion: "Use a SELECT query.",
      raw,
    };

  if (/interrupted|out of memory/i.test(raw))
    return {
      kind: "timeout",
      title: "That query is too heavy",
      explanation: "It used too much time or memory.",
      suggestion: "Check for a missing join condition (that multiplies every row by every row).",
      raw,
    };

  if (/Invalid regular expression/i.test(raw))
    return {
      kind: "runtime",
      title: "Invalid regular expression",
      explanation: "The pattern after REGEXP isn't a valid regular expression.",
      suggestion: "Check brackets and escapes in the pattern, e.g. '^[A-Z]'.",
      raw,
    };

  return {
    kind: "runtime",
    title: "SQLite reported an error",
    explanation: raw,
    suggestion: "Read the message carefully; the hints panel can help too.",
    raw,
  };
}

export function timeoutError(ms: number): FriendlyError {
  return {
    kind: "timeout",
    title: "The query took too long",
    explanation: `It ran for more than ${ms / 1000} seconds, so it was stopped and the SQL engine was restarted.`,
    suggestion:
      "Look for a JOIN without an ON condition (which pairs every row with every row) or a very complex pattern.",
  };
}
