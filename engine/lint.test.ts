import { describe, expect, it } from "vitest";
import { lintQuery } from "./lint";

const schema = { tables: [{ name: "soldiers", columns: ["name", "rank"] }] };

describe("lintQuery", () => {
  it("flags double-quoted text", () => {
    expect(lintQuery(`SELECT name FROM soldiers WHERE rank = "General"`, schema)[0]).toMatch(
      /single quotes/,
    );
  });
  it("accepts double-quoted identifiers and aliases", () => {
    expect(
      lintQuery(`SELECT "name" AS "Soldier Name" FROM "soldiers" ORDER BY "Soldier Name"`, schema),
    ).toEqual([]);
  });
  it("flags = NULL", () => {
    expect(lintQuery("SELECT name FROM soldiers WHERE rank = NULL", schema)[0]).toMatch(/IS NULL/);
  });
});
