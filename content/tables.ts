import type { Table } from "./schema";

/**
 * The few shapes of a content table the rest of the app reads. Every caller that needs a table's
 * columns, its rows or a schema map goes through here, so the mapping lives in one place.
 */

export const columnNames = (t: Table): string[] => t.columns.map((c) => c.name);

/** Name, column names and rows: what the canvas draws as input cards. */
export function tableShapes(tables: readonly Table[]) {
  return tables.map((t) => ({ name: t.name, columns: columnNames(t), rows: t.rows }));
}

/** Name and column names: what the engine uses to explain errors. */
export function tableColumns(tables: readonly Table[]) {
  return tables.map((t) => ({ name: t.name, columns: columnNames(t) }));
}

/** Table name to column names: what the editor completes from. */
export function tableSchema(tables: readonly Table[]): Record<string, string[]> {
  return Object.fromEntries(tables.map((t) => [t.name, columnNames(t)]));
}
