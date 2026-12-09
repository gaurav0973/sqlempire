import { describe, expect, it } from "vitest";
import { compareResults, rowKey, valuesEqual } from "./validator";
import type { ResultSet } from "./types";

const rs = (columns: string[], rows: (string | number | null)[][]): ResultSet => ({
  columns,
  rows,
  truncated: false,
});
const opts = { orderMatters: false, checkColumnNames: true };

describe("valuesEqual / rowKey", () => {
  it("treats NULL only equal to NULL", () => {
    expect(valuesEqual(null, null)).toBe(true);
    expect(valuesEqual(null, 0)).toBe(false);
    expect(valuesEqual("", null)).toBe(false);
  });
  it("tolerates float noise", () => {
    expect(valuesEqual(0.1 + 0.2, 0.3)).toBe(true);
    expect(valuesEqual(5, 5.0)).toBe(true);
    expect(valuesEqual(1, 1.01)).toBe(false);
    expect(rowKey([0.1 + 0.2])).toBe(rowKey([0.3]));
  });
  it("does not equate numbers and numeric strings", () => {
    expect(valuesEqual(5, "5")).toBe(false);
    expect(rowKey([5])).not.toBe(rowKey(["5"]));
  });
});

describe("compareResults", () => {
  const expected = rs(
    ["name", "rank"],
    [
      ["A", "x"],
      ["B", "y"],
      ["C", null],
    ],
  );

  it("passes regardless of row order when order does not matter", () => {
    const v = compareResults(
      rs(
        ["name", "rank"],
        [
          ["C", null],
          ["A", "x"],
          ["B", "y"],
        ],
      ),
      expected,
      opts,
    );
    expect(v.pass).toBe(true);
  });

  it("detects wrong order when order matters", () => {
    const v = compareResults(
      rs(
        ["name", "rank"],
        [
          ["B", "y"],
          ["A", "x"],
          ["C", null],
        ],
      ),
      expected,
      { ...opts, orderMatters: true },
    );
    expect(v.pass).toBe(false);
    expect(v.kind).toBe("order");
    expect(v.orderMismatchAt).toBe(0);
  });

  it("reports column count problems", () => {
    const v = compareResults(rs(["name"], [["A"], ["B"], ["C"]]), expected, opts);
    expect(v.kind).toBe("columns-count");
    expect(v.message).toContain("name, rank");
  });

  it("reports wrong column names but recognises correct values", () => {
    const v = compareResults(rs(["name", "r"], expected.rows), expected, opts);
    expect(v.kind).toBe("column-names");
    expect(v.title).toMatch(/Right data/);
    expect(v.message).toContain('"r" should be named "rank"');
  });

  it("ignores column-name case and can skip name checks", () => {
    expect(compareResults(rs(["NAME", "Rank"], expected.rows), expected, opts).pass).toBe(true);
    expect(
      compareResults(rs(["a", "b"], expected.rows), expected, { ...opts, checkColumnNames: false })
        .pass,
    ).toBe(true);
  });

  it("reports swapped columns", () => {
    const v = compareResults(rs(["rank", "name"], [["x", "A"]]), expected, opts);
    expect(v.kind).toBe("column-order");
  });

  it("gives a missing/extra diff for wrong row counts", () => {
    const v = compareResults(
      rs(
        ["name", "rank"],
        [
          ["A", "x"],
          ["B", "y"],
        ],
      ),
      expected,
      opts,
    );
    expect(v.kind).toBe("row-count");
    expect(v.diff?.missing).toEqual([["C", null]]);
    expect(v.diff?.extraCount).toBe(0);
  });

  it("handles duplicates as a multiset", () => {
    const e = rs(["a"], [[1], [1], [2]]);
    expect(compareResults(rs(["a"], [[1], [2], [2]]), e, opts).kind).toBe("rows");
    expect(compareResults(rs(["a"], [[2], [1], [1]]), e, opts).pass).toBe(true);
  });

  it("reports value differences with the same row count", () => {
    const v = compareResults(
      rs(
        ["name", "rank"],
        [
          ["A", "x"],
          ["B", "y"],
          ["C", "z"],
        ],
      ),
      expected,
      opts,
    );
    expect(v.kind).toBe("rows");
    expect(v.diff?.extra).toEqual([["C", "z"]]);
    expect(v.diff?.missing).toEqual([["C", null]]);
  });
});
