import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadProblems } from "@/content/loader";
import { problemJob } from "@/lib/answer-check";

vi.mock("server-only", () => ({}));
const { CheckPool } = await import("./server-check");

/** The real bundled worker, built into a temporary folder, so this tests what production runs. */
let dir: string;
let pool: InstanceType<typeof CheckPool>;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "check-worker-"));
  const file = join(dir, "check-worker.cjs");
  execFileSync(process.execPath, ["scripts/build-check-worker.mjs", file]);
  pool = new CheckPool(file, 1500);
}, 60_000);

afterAll(async () => {
  await pool.close();
  rmSync(dir, { recursive: true, force: true });
});

const problem = () => loadProblems()[0]!;

describe("check worker pool", () => {
  it("checks answers in the worker thread", async () => {
    const p = problem();
    const right = await pool.run(problemJob(p, p.solutions[0]!));
    expect(right.ok && right.verdict.pass).toBe(true);
    const wrong = await pool.run(problemJob(p, "SELECT 1 AS x"));
    expect(wrong.ok && wrong.verdict.pass).toBe(false);
  });

  it("stops a runaway query, then keeps working", async () => {
    const forever =
      "WITH RECURSIVE r(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM r) SELECT count(*) FROM r";
    const out = await pool.run(problemJob(problem(), forever));
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error.kind).toBe("timeout");
    const p = problem();
    const after = await pool.run(problemJob(p, p.solutions[0]!));
    expect(after.ok && after.verdict.pass).toBe(true);
  }, 20_000);

  it("runs checks one at a time, in order", async () => {
    const p = problem();
    const all = await Promise.all(
      [p.solutions[0]!, "SELECT 1 AS x", p.solutions[0]!].map((q) => pool.run(problemJob(p, q))),
    );
    expect(all.map((o) => o.ok && o.verdict.pass)).toEqual([true, false, true]);
  });
});
