import { identName, lex, significant } from "./lexer";
import type { SchemaInfo } from "./types";

/**
 * Warnings for mistakes SQLite accepts silently but that are almost always bugs for a beginner.
 * (SQLite treats an unknown "double-quoted" identifier as a string — a classic trap.)
 */
export function lintQuery(sql: string, schema: SchemaInfo): string[] {
  const out: string[] = [];
  const toks = significant(lex(sql).tokens);
  const known = new Set<string>();
  for (const t of schema.tables) {
    known.add(t.name.toLowerCase());
    for (const c of t.columns) known.add(c.toLowerCase());
  }
  // Aliases defined in the query are known too.
  toks.forEach((t, i) => {
    if (toks[i - 1]?.upper === "AS" && (t.type === "word" || t.type === "quoted"))
      known.add(identName(t).toLowerCase());
  });
  for (const t of toks) {
    if (t.type === "quoted" && t.value.startsWith('"') && !known.has(identName(t).toLowerCase())) {
      out.push(
        `${t.value} is in double quotes, which SQL reads as a column name. For text, use single quotes: '${identName(t)}'.`,
      );
      break;
    }
  }
  for (let i = 0; i < toks.length - 1; i++) {
    if (
      (toks[i]!.value === "=" || toks[i]!.value === "!=" || toks[i]!.value === "<>") &&
      toks[i + 1]!.upper === "NULL"
    ) {
      out.push(`"${toks[i]!.value} NULL" is never true. Use IS NULL or IS NOT NULL instead.`);
      break;
    }
  }
  return out;
}
