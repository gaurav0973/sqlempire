import { describe, expect, it } from "vitest";
import { timeAgo } from "./time";

const NOW = Date.parse("2026-03-10T12:00:00Z");
const ago = (s: number) => new Date(NOW - s * 1000).toISOString();

describe("timeAgo", () => {
  it("says just now under a minute", () => {
    expect(timeAgo(ago(20), NOW)).toBe("just now");
    expect(timeAgo(new Date(NOW + 5000).toISOString(), NOW)).toBe("just now");
  });
  it("counts minutes, hours and days, singular and plural", () => {
    expect(timeAgo(ago(60), NOW)).toBe("1 minute ago");
    expect(timeAgo(ago(5 * 60), NOW)).toBe("5 minutes ago");
    expect(timeAgo(ago(3600), NOW)).toBe("1 hour ago");
    expect(timeAgo(ago(7 * 3600), NOW)).toBe("7 hours ago");
    expect(timeAgo(ago(86400), NOW)).toBe("1 day ago");
    expect(timeAgo(ago(12 * 86400), NOW)).toBe("12 days ago");
  });
  it("uses a date after a month, and nothing for a bad value", () => {
    expect(timeAgo(ago(45 * 86400), NOW)).toMatch(/2026/);
    expect(timeAgo("not a date", NOW)).toBe("");
  });
});
