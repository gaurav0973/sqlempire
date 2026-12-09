import { describe, expect, it } from "vitest";
import { session, table } from "@/tests/helpers";
import type {
  FilterStage,
  GroupStage,
  JoinStage,
  OrderStage,
  SelectStage,
  Stage,
  TableStage,
} from "./types";

const soldiers = table(
  "soldiers",
  "id:INTEGER,name,legion_id:INTEGER,salary:INTEGER,boss_id:INTEGER",
  [
    [1, "Ann", 1, 9000, null],
    [2, "Bob", 1, 2000, 1],
    [3, "Cy", 2, 5000, 1],
    [4, "Di", 2, 2000, 3],
    [5, "Ed", null, 3000, null],
  ],
);
const legions = table("legions", "id:INTEGER,name", [
  [1, "Iron"],
  [2, "Storm"],
  [3, "Wolves"],
]);

async function viz(sql: string) {
  const s = await session([soldiers, legions]);
  const out = s.visualize(sql);
  if (!out.ok) throw new Error(out.error.title);
  return out;
}
async function stages(sql: string): Promise<Stage[]> {
  const out = await viz(sql);
  if (!out.viz.supported) throw new Error(out.viz.reason);
  return out.viz.stages;
}
const kinds = (s: Stage[]) => s.map((x) => x.kind);

describe("computeStages", () => {
  it("SELECT/WHERE/ORDER BY/LIMIT in logical order", async () => {
    const s = await stages(
      "SELECT name FROM soldiers WHERE salary >= 2500 ORDER BY salary DESC LIMIT 2",
    );
    expect(kinds(s)).toEqual(["source", "where", "select", "order", "limit", "result"]);
    const where = s[1] as FilterStage;
    expect(where.kept).toEqual([true, false, true, false, true]);
    expect(where.explanation).toContain("kept 3 of 5 rows");
    const order = s[3] as OrderStage;
    expect(order.output.rows).toEqual([["Ann"], ["Cy"], ["Ed"]]);
    expect(order.perm).toEqual([0, 1, 2]);
    const limit = s[4] as FilterStage;
    expect(limit.kept).toEqual([true, true, false]);
    expect((s[5] as TableStage).table.rows).toEqual([["Ann"], ["Cy"]]);
  });

  it("highlights clause ranges in the source", async () => {
    const sql = "SELECT name FROM soldiers WHERE salary > 1";
    const s = await stages(sql);
    expect(sql.slice(...s[1]!.range!)).toBe("WHERE salary > 1");
    expect(sql.slice(...s[0]!.range!)).toBe("FROM soldiers");
  });

  it("INNER JOIN pairs rows and drops unmatched", async () => {
    const s = await stages(
      "SELECT s.name, l.name FROM soldiers s JOIN legions l ON s.legion_id = l.id",
    );
    const j = s.find((x) => x.kind === "join") as JoinStage;
    expect(j.output.rows).toHaveLength(4);
    expect(j.pairs.every(([l, r]) => l !== null && r !== null)).toBe(true);
    expect(j.unmatchedLeft).toEqual([4]);
    expect(j.output.columns[0]).toBe("s.id");
    expect(j.explanation).toMatch(/dropped/);
  });

  it("LEFT JOIN keeps unmatched rows with NULLs", async () => {
    const s = await stages(
      "SELECT l.name, s.name FROM legions l LEFT JOIN soldiers s ON s.legion_id = l.id",
    );
    const j = s.find((x) => x.kind === "join") as JoinStage;
    const wolves = j.pairs.findIndex(([l]) => l === 2);
    expect(j.pairs[wolves]![1]).toBeNull();
    expect(j.explanation).toMatch(/kept with NULLs/);
  });

  it("self join", async () => {
    const s = await stages(
      "SELECT e.name, b.name AS boss FROM soldiers e JOIN soldiers b ON e.boss_id = b.id",
    );
    expect(kinds(s)).toEqual(["source", "join", "select", "result"]);
  });

  it("GROUP BY + HAVING collapses rows into buckets", async () => {
    const s = await stages(
      "SELECT legion_id, COUNT(*) AS n, AVG(salary) FROM soldiers GROUP BY legion_id HAVING n > 1",
    );
    expect(kinds(s)).toEqual(["source", "group", "having", "select", "result"]);
    const g = s[1] as GroupStage;
    expect(g.buckets).toHaveLength(3);
    expect(g.rowBucket[0]).toBe(g.rowBucket[1]);
    const h = s[2] as FilterStage;
    expect(h.keptCount).toBe(2);
    const sel = s[3] as SelectStage;
    expect(sel.grouped).toBe(true);
    expect(sel.aggregateColumns).toEqual([1, 2]);
    expect(sel.rowSource.every((b) => b >= 0)).toBe(true);
  });

  it("aggregate without GROUP BY makes one implicit group", async () => {
    const s = await stages("SELECT COUNT(*), MAX(salary) FROM soldiers WHERE salary > 2000");
    const g = s.find((x) => x.kind === "group") as GroupStage;
    expect(g.implicit).toBe(true);
    expect(g.buckets).toEqual([{ key: [], size: 3 }]);
  });

  it("GROUP BY ordinal and alias", async () => {
    const s = await stages(
      "SELECT legion_id AS l, SUM(salary) total FROM soldiers GROUP BY 1 ORDER BY total DESC",
    );
    expect(kinds(s)).toEqual(["source", "group", "select", "order", "result"]);
  });

  it("DISTINCT removes duplicates", async () => {
    const s = await stages("SELECT DISTINCT salary FROM soldiers");
    const d = s.find((x) => x.kind === "distinct") as FilterStage;
    expect(d.keptCount).toBe(4);
    expect(d.explanation).toMatch(/removed 1 duplicate/);
  });

  it("window functions keep rows and colour partitions", async () => {
    const s = await stages(
      "SELECT name, RANK() OVER (PARTITION BY legion_id ORDER BY salary DESC) AS r FROM soldiers",
    );
    const sel = s.find((x) => x.kind === "select") as SelectStage;
    expect(sel.windowColumns).toEqual([1]);
    expect(sel.partitions).toHaveLength(5);
    expect(new Set(sel.partitions).size).toBe(3);
  });

  it("uncorrelated subqueries get their own stage; correlated ones are explained", async () => {
    const s = await stages(
      "SELECT name FROM soldiers WHERE salary > (SELECT AVG(salary) FROM soldiers)",
    );
    const sq = s.find((x) => x.kind === "subquery") as TableStage;
    expect(sq.table.rows).toEqual([[4200]]);
    const c = await stages(
      "SELECT name FROM soldiers o WHERE salary = (SELECT MAX(salary) FROM soldiers i WHERE i.legion_id = o.legion_id)",
    );
    expect(c.find((x) => x.kind === "subquery")!.explanation).toMatch(/correlated/);
  });

  it("CTEs show their own table first", async () => {
    const s = await stages(
      "WITH rich AS (SELECT * FROM soldiers WHERE salary > 4000) SELECT name FROM rich",
    );
    expect(kinds(s)[0]).toBe("cte");
    expect((s[0] as TableStage).table.rows).toHaveLength(2);
  });

  it("queries without FROM", async () => {
    const s = await stages("SELECT 1 + 1 AS two");
    expect(kinds(s)).toEqual(["select", "result"]);
  });

  it("LIMIT with OFFSET", async () => {
    const s = await stages("SELECT id FROM soldiers ORDER BY id LIMIT 2 OFFSET 1");
    const l = s.find((x) => x.kind === "limit") as FilterStage;
    expect(l.kept).toEqual([false, true, true, false, false]);
  });

  it("steps through each part of a UNION, then stacks and de-duplicates", async () => {
    const s = await stages(
      "SELECT name FROM soldiers WHERE salary > 2500 UNION SELECT name FROM legions",
    );
    const k = kinds(s);
    expect(k.slice(0, 4)).toEqual(["source", "where", "select", "subquery"]);
    expect(k.slice(-3)).toEqual(["union", "distinct", "result"]);
    const stacked = s.find((x) => x.kind === "union") as TableStage;
    expect(stacked.table.rows).toHaveLength(6);
    expect(stacked.bands).toEqual([0, 0, 0, 1, 1, 1]);
    expect(s[1]!.clause).toBe("1 · WHERE");
  });

  it("UNION ALL keeps duplicates and applies a trailing ORDER BY to the whole result", async () => {
    const sql =
      "SELECT 'a' AS k, COUNT(*) AS n FROM soldiers UNION ALL SELECT 'b', COUNT(*) FROM legions ORDER BY n";
    const s = await stages(sql);
    expect(kinds(s)).not.toContain("distinct");
    const tail = s[s.length - 2] as TableStage;
    expect(sql.slice(...tail.range!)).toBe("ORDER BY n");
    expect((s[s.length - 1] as TableStage).table.rows).toEqual([
      ["b", 3],
      ["a", 5],
    ]);
  });

  it("degrades gracefully for unsupported syntax but still returns the result", async () => {
    const out = await viz(
      "SELECT name, ROW_NUMBER() OVER w FROM soldiers WINDOW w AS (ORDER BY salary)",
    );
    expect(out.viz.supported).toBe(false);
    expect(out.final.rows.length).toBe(5);
  });

  it("reports SQL errors instead of stages", async () => {
    const s = await session([soldiers]);
    const out = s.visualize("SELECT nope FROM soldiers");
    expect(out.ok).toBe(false);
  });
});
