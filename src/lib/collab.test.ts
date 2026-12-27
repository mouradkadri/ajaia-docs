import { describe, expect, it } from "vitest";
import { conflictMessage, isEmptyDoc, isPresent, isStaleWrite, shouldSnapshot } from "./collab";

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
  it("isStaleWrite compares content revisions; undefined means overwrite", () => {
    expect(isStaleWrite(4, 4)).toBe(false);
    expect(isStaleWrite(3, 4)).toBe(true);
    expect(isStaleWrite(undefined, 4)).toBe(false);
  });
  it("conflictMessage distinguishes another tab of the same user from another person", () => {
    expect(conflictMessage({ id: "a", name: "Alice" }, "a")).toMatch(/another tab/);
    expect(conflictMessage({ id: "b", name: "Bob" }, "a")).toBe("Bob edited this document since you loaded it");
  });
  it("isEmptyDoc ignores blank paragraphs only", () => {
    expect(isEmptyDoc({ type: "doc", content: [{ type: "paragraph" }] })).toBe(true);
    expect(isEmptyDoc({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x" }] }] })).toBe(false);
    expect(isEmptyDoc({ type: "doc", content: [{ type: "horizontalRule" }] })).toBe(false);
  });
});
