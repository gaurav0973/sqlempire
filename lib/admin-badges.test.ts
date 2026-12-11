import { describe, expect, it } from "vitest";
import { ALL_BADGES } from "./admin-badges";

describe("ALL_BADGES", () => {
  it("lists every badge once, with a name", () => {
    expect(ALL_BADGES.length).toBeGreaterThan(10);
    expect(new Set(ALL_BADGES.map((b) => b.id)).size).toBe(ALL_BADGES.length);
    for (const b of ALL_BADGES) expect(b.name.length).toBeGreaterThan(0);
  });
});
