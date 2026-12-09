import { describe, expect, it } from "vitest";
import { findCalls, findSubqueries, parseQuery, substituteAliases } from "./clauses";

const ok = (sql: string) => {
  const r = parseQuery(sql);
  if (!r.ok) throw new Error(r.reason);
  return r.query;
};

describe("parseQuery", () => {
  it("splits all clauses with exact ranges", () => {
    const sql =
      "SELECT name, salary*12 AS yearly FROM soldiers s WHERE salary > 2000 GROUP BY name HAVING COUNT(*) > 0 ORDER BY yearly DESC LIMIT 3;";
    const q = ok(sql);
    expect(q.select.items.map((i) => [i.expr, i.alias])).toEqual([
      ["name", undefined],
      ["salary*12", "yearly"],
    ]);
    expect(q.from!.text).toBe("soldiers s");
    expect(q.where!.text).toBe("salary > 2000");
    expect(sql.slice(...q.where!.range)).toBe("WHERE salary > 2000");
    expect(q.groupBy!.terms).toEqual(["name"]);
    expect(q.having!.text).toBe("COUNT(*) > 0");
    expect(q.orderBy!.terms).toEqual(["yearly DESC"]);
    expect(q.limit!.text).toBe("3");
  });

  it("ignores keywords inside strings, comments and parentheses", () => {
    const q = ok(
      "SELECT 'from where' AS x, (SELECT MAX(a) FROM t WHERE b = 1) m -- FROM nowhere\nFROM t2",
    );
    expect(q.select.items.map((i) => i.alias)).toEqual(["x", "m"]);
    expect(q.from!.text).toBe("t2");
    expect(q.where).toBeUndefined();
  });

  it("detects bare aliases but not qualified columns or CASE ... END", () => {
    const q = ok(
      "SELECT s.name, COUNT(*) total, CASE WHEN a THEN 1 END, x COLLATE NOCASE FROM t s",
    );
    expect(q.select.items.map((i) => i.alias)).toEqual([undefined, "total", undefined, undefined]);
  });

  it("parses joins of every kind", () => {
    const q = ok(
      "SELECT * FROM a JOIN b ON a.id = b.a_id LEFT OUTER JOIN c AS cc USING (id) CROSS JOIN d, e NATURAL JOIN f",
    );
    expect(q.from!.segments.map((s) => [s.joinType, s.alias])).toEqual([
      ["FROM", "a"],
      ["INNER JOIN", "b"],
      ["LEFT JOIN", "cc"],
      ["CROSS JOIN", "d"],
      [",", "e"],
      ["NATURAL JOIN", "f"],
    ]);
    expect(q.from!.segments[1]!.on).toBe("a.id = b.a_id");
    expect(q.from!.segments[2]!.using).toBe("id");
  });

  it("parses derived tables and CTEs", () => {
    const q = ok(
      "WITH t AS (SELECT 1 AS a), u(x) AS (SELECT 2) SELECT * FROM (SELECT a FROM t) AS d",
    );
    expect(q.with!.ctes.map((c) => c.name)).toEqual(["t", "u"]);
    expect(q.from!.segments[0]).toMatchObject({ isSubquery: true, alias: "d" });
  });

  it("handles DISTINCT and quoted identifiers", () => {
    const q = ok('SELECT DISTINCT "first name" AS "Name" FROM [my table]');
    expect(q.select.distinct).toBe(true);
    expect(q.select.items[0]!.alias).toBe("Name");
    expect(q.from!.segments[0]!.tableName).toBe("my table");
  });

  it.each([
    ["SELECT a FROM t UNION SELECT a FROM u", /UNION/],
    ["SELECT a FROM t WHERE (a = 1", /parenthes/],
    ["SELECT a FROM t WHERE 'oops", /unclosed/],
    ["SELECT a FROM t ORDER BY a WHERE a = 1", /out of order/],
    ["SELECT a, FROM t", /empty item/],
    ["VALUES (1)", /VALUES/],
    ["SELECT a FROM t WHERE", /nothing after/],
  ])("rejects %s gracefully", (sql, reason) => {
    const r = parseQuery(sql);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(reason);
  });
});

describe("findCalls", () => {
  it("finds aggregates, skips subqueries and multi-arg MIN/MAX", () => {
    const calls = findCalls("COUNT(*) + SUM(x) + MAX(a, b) + (SELECT AVG(y) FROM t)");
    expect(calls.map((c) => c.name)).toEqual(["COUNT", "SUM"]);
  });
  it("marks window functions and their partition", () => {
    const [c] = findCalls("SUM(value) OVER (PARTITION BY legion_id ORDER BY salary DESC)");
    expect(c).toMatchObject({ window: true, partitionBy: "legion_id" });
    expect(findCalls("ROW_NUMBER() OVER (ORDER BY a)")[0]!.window).toBe(true);
  });
});

describe("helpers", () => {
  it("substitutes aliases and ordinals", () => {
    const q = ok("SELECT legion_id AS l, COUNT(*) AS n FROM s");
    expect(substituteAliases("n > 2", q.select.items, false)).toBe("(COUNT(*)) > 2");
    expect(substituteAliases("1", q.select.items, true)).toBe("(legion_id)");
    expect(substituteAliases("s.n > 2", q.select.items, false)).toBe("s.n > 2");
  });
  it("finds subqueries in a range", () => {
    const sql = "SELECT a FROM t WHERE a IN (SELECT b FROM u) AND EXISTS (SELECT 1 FROM v)";
    const q = ok(sql);
    expect(findSubqueries(sql, q.where!.body).map((s) => s.text)).toEqual([
      "SELECT b FROM u",
      "SELECT 1 FROM v",
    ]);
  });
});
