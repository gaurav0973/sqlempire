import { EditorState } from "@codemirror/state";
import { CompletionContext } from "@codemirror/autocomplete";
import { describe, expect, it } from "vitest";
import { sqlCompletionSource, tablesInScope, type SqlSchema } from "./sql-completion";

const schema: SqlSchema = {
  Visits: ["visit_id", "customer_id"],
  Transactions: ["transaction_id", "visit_id", "amount"],
};

/** Complete at the `|` marker. */
function complete(marked: string, explicit = false) {
  const pos = marked.indexOf("|");
  const doc = marked.replace("|", "");
  const state = EditorState.create({ doc });
  const result = sqlCompletionSource(() => schema)(new CompletionContext(state, pos, explicit));
  return result && !(result instanceof Promise) ? result : null;
}
const labels = (r: ReturnType<typeof complete>) => r?.options.map((o) => o.label) ?? [];

describe("tablesInScope", () => {
  it("reads aliases from FROM and JOIN, with or without AS", () => {
    const doc =
      "SELECT 1 FROM Visits v LEFT JOIN Transactions AS t ON t.visit_id = v.visit_id WHERE 1";
    expect(tablesInScope(doc, doc.length, schema)).toEqual([
      { alias: "v", table: "Visits" },
      { alias: "t", table: "Transactions" },
    ]);
  });
  it("does not mistake a clause keyword for an alias", () => {
    const doc = "SELECT * FROM Visits WHERE visit_id = 1";
    expect(tablesInScope(doc, doc.length, schema)).toEqual([{ alias: "Visits", table: "Visits" }]);
  });
  it("only looks at the statement under the cursor", () => {
    const doc = "SELECT * FROM Visits; SELECT * FROM Transactions t";
    expect(tablesInScope(doc, doc.length, schema)).toEqual([{ alias: "t", table: "Transactions" }]);
  });
  it("handles a comma-separated FROM list and ignores text in strings", () => {
    const doc = "SELECT 'FROM Visits' FROM Visits a, Transactions b";
    expect(tablesInScope(doc, doc.length, schema).map((s) => s.alias)).toEqual(["a", "b"]);
  });
});

describe("sqlCompletionSource", () => {
  it("offers only tables after FROM, inserted as plain names", () => {
    const r = complete("SELECT * FROM Vi|");
    expect(labels(r)).toEqual(["Visits", "Transactions"]);
    // No `apply`, so the label itself is inserted: no backticks or quotes.
    expect(r!.options.every((o) => o.apply === undefined)).toBe(true);
  });
  it("offers the columns of an alias after the dot", () => {
    const r = complete("SELECT v.cu| FROM Visits v");
    expect(labels(r)).toEqual(["visit_id", "customer_id"]);
    expect(r!.from).toBe("SELECT v.".length);
  });
  it("resolves a table name used without an alias", () => {
    expect(labels(complete("SELECT Transactions.am|"))).toEqual([
      "transaction_id",
      "visit_id",
      "amount",
    ]);
  });
  it("suggests the columns of tables in scope, plus aliases and functions", () => {
    const l = labels(complete("SELECT cu| FROM Visits v"));
    expect(l).toContain("customer_id");
    expect(l).toContain("v");
    expect(l).toContain("COUNT");
    expect(l).not.toContain("amount");
  });
  it("qualifies a column that exists in both joined tables", () => {
    const l = labels(complete("SELECT vis| FROM Visits v JOIN Transactions t ON 1"));
    expect(l).toContain("v.visit_id");
    expect(l).toContain("t.visit_id");
    expect(l).not.toContain("visit_id");
  });
  it("stays quiet when nothing is typed, and inside strings", () => {
    expect(complete("SELECT |")).toBeNull();
    expect(complete("SELECT * FROM Visits WHERE x = 'Vi|'")).toBeNull();
  });
  it("lists everything on an explicit request", () => {
    expect(complete("SELECT |", true)!.options.length).toBeGreaterThan(5);
  });
});
