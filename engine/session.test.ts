import { describe, expect, it } from "vitest";
import { getSql, session, table } from "@/tests/helpers";
import { LevelSession } from "./session";

const soldiers = table("soldiers", "id:INTEGER,name,salary:INTEGER,email", [
  [1, "Ann", 3000, "ann@legion.emp"],
  [2, "Bob", 2000, null],
  [3, "Cy", 5000, "Cy@x"],
]);

describe("LevelSession", () => {
  it("runs queries and caps rows", async () => {
    const s = await session([soldiers]);
    const r = s.run("SELECT * FROM soldiers", 2);
    expect(r.ok && r.result.rows.length).toBe(2);
    expect(r.ok && r.result.truncated).toBe(true);
  });

  it("is read-only even if the guard is bypassed", async () => {
    const s = await session([soldiers]);
    expect(() => s.exec.query("DELETE FROM soldiers", 10)).toThrow(/readonly/i);
  });

  it("supports REGEXP", async () => {
    const s = await session([soldiers]);
    const r = s.run("SELECT name FROM soldiers WHERE email REGEXP '^[a-z]+@legion\\.emp$'");
    expect(r.ok && r.result.rows).toEqual([["Ann"]]);
  });

  it("translates errors into friendly messages", async () => {
    const s = await session([soldiers]);
    const r = s.run("SELECT nmae FROM soldiers");
    expect(!r.ok && r.error.title).toContain('"nmae"');
    expect(!r.ok && r.error.suggestion).toContain('"name"');
    const t = s.run("SELECT * FROM soldier");
    expect(!t.ok && t.error.suggestion).toContain('"soldiers"');
    const k = s.run("SELCT * FROM soldiers");
    expect(!k.ok && k.error.suggestion).toContain("SELECT");
    const a = s.run("SELECT name FROM soldiers WHERE COUNT(*) > 1");
    expect(!a.ok && a.error.suggestion).toContain("HAVING");
    const i = s.run("SELECT name FROM soldiers WHERE name = 'Ann");
    expect(!i.ok && i.error.kind).toBe("syntax");
  });

  it("checks answers against reference solutions", async () => {
    const s = await session([soldiers]);
    const spec = {
      solutions: ["SELECT name FROM soldiers WHERE salary > 2500"],
      orderMatters: false,
      checkColumnNames: true,
    };
    const good = s.check("select NAME from soldiers where salary >= 3000", spec);
    expect(good.ok && good.verdict.pass).toBe(true);
    const bad = s.check("SELECT name FROM soldiers", spec);
    expect(bad.ok && bad.verdict.kind).toBe("row-count");
    expect(bad.ok && bad.verdict.diff?.extra).toEqual([["Bob"]]);
  });
});

describe("mutation problems (DELETE)", () => {
  const person = table("Person", "id:INTEGER,email", [
    [1, "a@x"],
    [2, "b@x"],
    [3, "a@x"],
  ]);
  const mode = {
    kind: "mutation",
    checkQuery: "SELECT id, email FROM Person ORDER BY id",
  } as const;
  const spec = {
    solutions: ["DELETE FROM Person WHERE id NOT IN (SELECT MIN(id) FROM Person GROUP BY email)"],
    orderMatters: false,
    checkColumnNames: true,
  };

  it("runs the DELETE on a fresh copy each time and checks the table afterwards", async () => {
    const s = new LevelSession(await getSql(), [person], mode);
    const run = s.run("DELETE FROM Person WHERE id = 3");
    expect(run.ok && run.result.rows).toEqual([
      [1, "a@x"],
      [2, "b@x"],
    ]);
    // The original rows are untouched, so a second run starts from scratch.
    const again = s.run("DELETE FROM Person WHERE id = 1");
    expect(again.ok && again.result.rows).toEqual([
      [2, "b@x"],
      [3, "a@x"],
    ]);
    const check = s.check("DELETE FROM Person WHERE id = 3", spec);
    expect(check.ok && check.verdict.pass).toBe(true);
  });

  it("only accepts DELETE, and visualises which rows it removes", async () => {
    const s = new LevelSession(await getSql(), [person], mode);
    const sel = s.run("SELECT * FROM Person");
    expect(sel.ok).toBe(false);
    const drop = s.run("DELETE FROM Person; DROP TABLE Person");
    expect(drop.ok).toBe(false);
    const v = s.visualize("DELETE FROM Person WHERE id = 3");
    expect(v.ok && v.viz.supported && v.viz.stages.map((x) => x.clause)).toEqual([
      "FROM",
      "DELETE",
      "RESULT",
    ]);
  });
});

describe("MySQL compatibility functions", () => {
  it("DATEDIFF, DATE_FORMAT, YEAR/MONTH/DAY, CHAR_LENGTH, IF and CONCAT", async () => {
    const s = await session([table("t", "d", [["2020-03-01"]])]);
    const r = s.run(
      "SELECT DATEDIFF(d, '2020-02-28'), DATE_FORMAT(d, '%Y-%m'), YEAR(d), MONTH(d), DAY(d), CHAR_LENGTH('héllo'), IF(1 > 0, 'y', 'n'), CONCAT('a', 'b') FROM t",
    );
    expect(r.ok && r.result.rows[0]).toEqual([2, "2020-03", 2020, 3, 1, 5, "y", "ab"]);
  });
});
