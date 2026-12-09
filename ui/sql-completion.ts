import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";

export type SqlSchema = Record<string, string[]>;

/**
 * Autocomplete for the problem's own tables. CodeMirror's built-in schema completion wraps mixed-case
 * names in backticks (`Visits`), which the highlighter then colours like a string, so accepting a
 * suggestion looked as if it had inserted text. This source inserts plain names and also knows the
 * query: tables after FROM/JOIN, the columns of `alias.` and of the tables in scope elsewhere.
 */

const FUNCTIONS: ReadonlyArray<readonly [name: string, detail: string]> = [
  ["COUNT", "how many rows"],
  ["SUM", "add up a column"],
  ["AVG", "average of a column"],
  ["MIN", "smallest value"],
  ["MAX", "largest value"],
  ["ROUND", "round a number"],
  ["ABS", "absolute value"],
  ["COALESCE", "first value that is not NULL"],
  ["IFNULL", "a fallback for NULL"],
  ["IIF", "if / then / else"],
  ["LENGTH", "length of text"],
  ["CHAR_LENGTH", "length of text"],
  ["UPPER", "to capital letters"],
  ["LOWER", "to small letters"],
  ["TRIM", "remove spaces at the ends"],
  ["SUBSTR", "part of some text"],
  ["REPLACE", "swap text for other text"],
  ["CONCAT", "join pieces of text"],
  ["GROUP_CONCAT", "join a group's values"],
  ["DATE", "turn into a date"],
  ["STRFTIME", "format a date"],
  ["DATE_FORMAT", "format a date"],
  ["DATEDIFF", "days between two dates"],
  ["YEAR", "year of a date"],
  ["MONTH", "month of a date"],
  ["DAY", "day of a date"],
  ["CAST", "change a value's type"],
  ["ROW_NUMBER", "number the rows"],
  ["RANK", "rank with ties"],
  ["DENSE_RANK", "rank without gaps"],
  ["LAG", "value from the previous row"],
  ["LEAD", "value from the next row"],
];

/** Words that may follow a table name without being its alias. */
const NOT_ALIAS = new Set(
  "ON USING WHERE GROUP ORDER HAVING LIMIT OFFSET LEFT RIGHT INNER OUTER CROSS FULL NATURAL JOIN UNION EXCEPT INTERSECT WINDOW SET SELECT".split(
    " ",
  ),
);

export interface ScopeEntry {
  /** The name to type before the dot: the alias if there is one, otherwise the table. */
  alias: string;
  table: string;
}

/** The tables the statement under the cursor reads from (FROM / JOIN, with aliases). */
export function tablesInScope(doc: string, pos: number, schema: SqlSchema): ScopeEntry[] {
  const start = doc.lastIndexOf(";", Math.max(0, pos - 1)) + 1;
  const endAt = doc.indexOf(";", pos);
  const text = doc
    .slice(start, endAt === -1 ? doc.length : endAt)
    // Strings must not count as SQL.
    .replace(/'(?:[^']|'')*'?/g, " ");
  const tokens = text.match(/[A-Za-z_]\w*|[,()]|\S/g) ?? [];
  const byLower = new Map(Object.keys(schema).map((t) => [t.toLowerCase(), t]));
  const scope: ScopeEntry[] = [];
  const isWord = (t?: string) => !!t && /^[A-Za-z_]/.test(t);

  for (let i = 0; i < tokens.length; i++) {
    const kw = tokens[i]!.toUpperCase();
    if (kw !== "FROM" && kw !== "JOIN") continue;
    for (let j = i + 1; j < tokens.length;) {
      const table = byLower.get((tokens[j] ?? "").toLowerCase());
      if (!table) break;
      let alias = table;
      j++;
      if (tokens[j]?.toUpperCase() === "AS") j++;
      if (isWord(tokens[j]) && !NOT_ALIAS.has(tokens[j]!.toUpperCase())) alias = tokens[j++]!;
      scope.push({ alias, table });
      // FROM a, b: a comma-separated list continues the same clause.
      if (kw === "FROM" && tokens[j] === ",") j++;
      else break;
    }
  }
  return scope;
}

export function sqlCompletionSource(getSchema: () => SqlSchema): CompletionSource {
  return (context: CompletionContext): CompletionResult | null => {
    const schema = getSchema();
    const tableNames = Object.keys(schema);
    const doc = context.state.doc.toString();

    // Inside a string literal there is nothing to complete.
    const line = context.state.doc.lineAt(context.pos);
    const beforeOnLine = line.text.slice(0, context.pos - line.from);
    if ((beforeOnLine.split("'").length - 1) % 2 === 1) return null;

    // alias.column
    const qualified = context.matchBefore(/[A-Za-z_]\w*\.\w*$/);
    if (qualified) {
      const dot = qualified.text.indexOf(".");
      const name = qualified.text.slice(0, dot).toLowerCase();
      const hit = tablesInScope(doc, context.pos, schema).find(
        (s) => s.alias.toLowerCase() === name,
      );
      const table = hit?.table ?? tableNames.find((t) => t.toLowerCase() === name);
      if (!table) return null;
      return {
        from: qualified.from + dot + 1,
        options: schema[table]!.map((c) => ({ label: c, type: "property", detail: table })),
        validFor: /^\w*$/,
      };
    }

    const word = context.matchBefore(/\w*/);
    if (!word || (word.from === word.to && !context.explicit)) return null;
    const before = doc.slice(0, word.from);
    const inTableSlot =
      /\b(?:FROM|JOIN)\s+$/i.test(before) ||
      /\bFROM\s+[\w.]+(?:\s+(?:AS\s+)?\w+)?\s*,\s*$/i.test(before);

    const options: Completion[] = [];
    if (inTableSlot) {
      for (const t of tableNames)
        options.push({ label: t, type: "class", detail: "table", boost: 10 });
      return { from: word.from, options, validFor: /^\w*$/ };
    }

    const scope = tablesInScope(doc, context.pos, schema);
    const entries = scope.length ? scope : tableNames.map((t) => ({ alias: t, table: t }));
    const seen = new Map<string, number>();
    for (const e of entries) for (const c of schema[e.table]!) seen.set(c, (seen.get(c) ?? 0) + 1);
    for (const e of entries) {
      for (const c of schema[e.table]!) {
        // A column in two joined tables must say which one, so offer it qualified.
        const label = (seen.get(c) ?? 0) > 1 && scope.length > 1 ? `${e.alias}.${c}` : c;
        options.push({ label, type: "property", detail: e.table, boost: 5 });
      }
    }
    for (const e of scope)
      options.push({
        label: e.alias,
        type: "variable",
        detail: e.alias === e.table ? "table" : e.table,
        boost: 2,
      });
    for (const [name, detail] of FUNCTIONS)
      options.push(
        snippetCompletion(`${name}(\${})`, { label: name, type: "function", detail, boost: 1 }),
      );
    return { from: word.from, options, validFor: /^\w*$/ };
  };
}
