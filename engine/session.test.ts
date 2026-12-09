import { describe, expect, it } from "vitest";
import { session, table } from "@/tests/helpers";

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
    const spec = { solutions: ["SELECT name FROM soldiers WHERE salary > 2500"], orderMatters: false, checkColumnNames: true };
    const good = s.check("select NAME from soldiers where salary >= 3000", spec);
    expect(good.ok && good.verdict.pass).toBe(true);
    const bad = s.check("SELECT name FROM soldiers", spec);
    expect(bad.ok && bad.verdict.kind).toBe("row-count");
    expect(bad.ok && bad.verdict.diff?.extra).toEqual([["Bob"]]);
  });
});
