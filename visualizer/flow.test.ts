import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { getProblem } from "@/content/loader";
import { LevelSession } from "@/engine/session";
import { buildFlow, resolveFlow, type FlowInputTable } from "./flow";

const SOLUTION =
  "SELECT v.customer_id, COUNT(*) AS count_no_trans FROM Visits v LEFT JOIN Transactions t ON t.visit_id = v.visit_id WHERE t.transaction_id IS NULL GROUP BY v.customer_id";

async function flowFor(sql: string) {
  const p = getProblem("customer-who-visited-but-did-not-make-any-transactions")!;
  const session = new LevelSession(await initSqlJs(), p.tables, { kind: "query" });
  const out = session.visualize(sql);
  session.close();
  if (!out.ok || !out.viz.supported) throw new Error("not visualizable");
  const tables: FlowInputTable[] = p.tables.map((t) => ({
    name: t.name,
    columns: t.columns.map((c) => c.name),
    rows: t.rows,
  }));
  return buildFlow(out.viz.stages, tables);
}

describe("buildFlow", () => {
  it("a plain SELECT highlights the table and adds one output card", async () => {
    const flow = await flowFor("SELECT * FROM Visits");
    expect(flow.inputs.map((c) => c.title)).toEqual(["Visits", "Transactions"]);
    expect(flow.steps.map((s) => s.clause)).toEqual(["FROM", "SELECT"]);
    expect(flow.steps[0]!.uses).toEqual(["in:Visits"]);
    expect(flow.cards).toHaveLength(1);
    expect(flow.finalId).toBe(flow.cards[0]!.id);
    // Each output row comes from the same row of the input table.
    expect(flow.cards[0]!.rows[3]!.from).toEqual([{ card: "in:Visits", row: 3 }]);
  });

  it("chains join, where, group and select, linking every row to its source", async () => {
    const flow = await flowFor(SOLUTION);
    expect(flow.steps.map((s) => s.clause)).toEqual([
      "FROM",
      "LEFT JOIN",
      "WHERE",
      "GROUP BY",
      "SELECT",
    ]);
    const [join, where, group, select] = flow.cards;
    expect(join!.rows).toHaveLength(10);
    // Visit 5 had three transactions, so three joined rows each link to the visit and a transaction.
    const fanOut = join!.rows.filter((r) =>
      r.from.some((f) => f.card === "in:Visits" && f.row === 3),
    );
    expect(fanOut).toHaveLength(3);
    expect(fanOut.every((r) => r.from.some((f) => f.card === "in:Transactions"))).toBe(true);
    // A visit with no transaction is an unmatched row with only a left source.
    const unmatched = join!.rows.filter((r) => r.unmatched);
    expect(unmatched).toHaveLength(5);
    expect(unmatched.every((r) => r.from.length === 1)).toBe(true);

    expect(where!.rows).toHaveLength(5);
    // The join card's rejected rows are marked as removed by the WHERE step.
    expect(join!.rows.filter((r) => r.outBy === "s2")).toHaveLength(5);

    expect(group!.rows.map((r) => r.bucket)).toEqual([0, 1, 2, 2, 3]);
    expect(group!.rows.filter((r) => r.groupHeader)).toHaveLength(4);

    expect(select!.rows.map((r) => r.cells)).toHaveLength(4);
    // Customer 54 made three visits but bought something on one, so two are empty: that output row
    // links back to both of its grouped rows.
    const c54 = select!.rows.find((r) => r.cells[0] === 54)!;
    expect(c54.cells[1]).toBe(2);
    expect(c54.from).toHaveLength(2);
    expect(select!.aggregateColumns).toEqual([1]);
    expect(flow.finalId).toBe(select!.id);
  });
});

describe("resolveFlow", () => {
  it("shows rejected rows and verdicts only once the rejecting step is visible", async () => {
    const flow = await flowFor(SOLUTION);
    const before = resolveFlow(flow, 2); // FROM + LEFT JOIN
    expect(before.cards).toHaveLength(1);
    expect(before.cards[0]!.rows.every((r) => !r.out && !r.verdict)).toBe(true);
    const after = resolveFlow(flow, 3); // + WHERE
    expect(after.cards).toHaveLength(2);
    expect(after.cards[0]!.rows.filter((r) => r.out)).toHaveLength(5);
    expect(after.cards[0]!.rows.filter((r) => r.verdict?.pass)).toHaveLength(5);
  });

  it("highlights input tables only after a visible clause reads them", async () => {
    const flow = await flowFor(SOLUTION);
    expect(resolveFlow(flow, 0).inputs.some((c) => c.used)).toBe(false);
    expect(resolveFlow(flow, 1).inputs.map((c) => c.used)).toEqual([true, false]);
    expect(resolveFlow(flow, 2).inputs.map((c) => c.used)).toEqual([true, true]);
  });
});
