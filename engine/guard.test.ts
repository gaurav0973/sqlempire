import { describe, expect, it } from "vitest";
import { guardStatement } from "./guard";

describe("guardStatement", () => {
  it("allows SELECT and WITH", () => {
    expect(guardStatement("SELECT 1").ok).toBe(true);
    expect(guardStatement("  -- hi\n select * from t;  ").ok).toBe(true);
    expect(guardStatement("WITH x AS (SELECT 1) SELECT * FROM x").ok).toBe(true);
  });
  it("strips a trailing semicolon", () => {
    const g = guardStatement("SELECT 1;  ");
    expect(g.ok && g.sql).toBe("SELECT 1");
  });
  it.each([
    "DROP TABLE soldiers",
    "INSERT INTO t VALUES (1)",
    "UPDATE t SET a = 1",
    "DELETE FROM t",
    "PRAGMA table_info(t)",
    "ATTACH 'x.db' AS x",
    "CREATE TABLE x (a)",
    "WITH x AS (SELECT 1) DELETE FROM t",
    "EXPLAIN SELECT 1",
  ])("blocks %s", (sql) => {
    expect(guardStatement(sql).ok).toBe(false);
  });
  it("blocks multiple statements", () => {
    const g = guardStatement("SELECT 1; DROP TABLE t");
    expect(g.ok).toBe(false);
    expect(!g.ok && g.title).toMatch(/one query/i);
  });
  it("is not fooled by keywords inside strings or comments", () => {
    expect(guardStatement("SELECT 'DROP TABLE x; DELETE' AS s").ok).toBe(true);
    expect(guardStatement("SELECT 1 /* ; DROP */").ok).toBe(true);
  });
  it("allows the replace() string function", () => {
    expect(guardStatement("SELECT replace(name, 'a', 'b') FROM t").ok).toBe(true);
  });
  it("rejects empty input", () => {
    expect(guardStatement("   ").ok).toBe(false);
    expect(guardStatement(" ; ").ok).toBe(false);
  });
});
