import { describe, expect, it } from "vitest";
import { isAdminMetadata } from "./admin-role";

describe("isAdminMetadata", () => {
  it("is true only for the admin role", () => {
    expect(isAdminMetadata({ role: "admin" })).toBe(true);
    expect(isAdminMetadata({ role: "Admin" })).toBe(false);
    expect(isAdminMetadata({ role: "user" })).toBe(false);
    expect(isAdminMetadata({ roles: ["admin"] })).toBe(false);
    expect(isAdminMetadata({})).toBe(false);
  });
  it("is false for anything that is not an object", () => {
    for (const v of [null, undefined, "admin", 1, true]) expect(isAdminMetadata(v)).toBe(false);
  });
});
