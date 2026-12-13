import { describe, expect, it } from "vitest";
import type { CheckOutcome } from "@/engine/types";
import { toSubmission } from "./answer-check";

const ran = (pass: boolean, kind: string) =>
  ({ ok: true, verdict: { pass, kind } }) as unknown as CheckOutcome;

describe("toSubmission", () => {
  it("saves the verdict of a query that ran", () => {
    expect(toSubmission(ran(true, "pass"), "SELECT 1", undefined)).toMatchObject({
      query: "SELECT 1",
      pass: true,
      verdict: "pass",
    });
    expect(toSubmission(ran(false, "rows"), "SELECT 2", undefined)).toMatchObject({
      pass: false,
      verdict: "rows",
    });
  });
  it("saves a query that could not run as a failed error", () => {
    const out = { ok: false, error: {} } as unknown as CheckOutcome;
    expect(toSubmission(out, "SELEC", undefined)).toMatchObject({ pass: false, verdict: "error" });
  });
});
