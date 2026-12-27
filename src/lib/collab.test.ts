import { describe, expect, it } from "vitest";
import { isPresent, isStaleWrite, shouldSnapshot } from "./collab";

const t = (s: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, s));

describe("collab helpers", () => {
  it("isPresent uses a 30s TTL", () => {
    expect(isPresent(t(0), t(29))).toBe(true);
    expect(isPresent(t(0), t(30))).toBe(false);
  });
  it("shouldSnapshot when no version exists or the last is older than 5 minutes", () => {
    expect(shouldSnapshot(null, t(0))).toBe(true);
    expect(shouldSnapshot(t(0), t(299))).toBe(false);
    expect(shouldSnapshot(t(0), t(300))).toBe(true);
  });
  it("isStaleWrite detects saves based on an outdated version", () => {
    const server = new Date("2026-01-01T00:00:05.123Z");
    expect(isStaleWrite("2026-01-01T00:00:05.123Z", server)).toBe(false);
    expect(isStaleWrite("2026-01-01T00:00:04.000Z", server)).toBe(true);
    expect(isStaleWrite(undefined, server)).toBe(false);
  });
});
