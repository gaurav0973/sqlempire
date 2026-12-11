import { describe, expect, it } from "vitest";
import generated from "./generated/slugs.json";
import { computeKnownSlugs } from "./slugs";

describe("generated slug list", () => {
  it("matches the content (run `npx tsx scripts/build-slugs.ts` if this fails)", () => {
    expect(generated).toEqual(computeKnownSlugs());
  });
});
