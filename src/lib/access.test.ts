import { describe, expect, it } from "vitest";
import { can, resolveRole, type Action } from "./access";

const doc = {
  ownerId: "alice",
  shares: [
    { userId: "bob", role: "EDITOR" as const },
    { userId: "carol", role: "VIEWER" as const },
  ],
};

describe("resolveRole", () => {
  it("identifies owner, editor, viewer and strangers", () => {
    expect(resolveRole(doc, "alice")).toBe("owner");
    expect(resolveRole(doc, "bob")).toBe("editor");
    expect(resolveRole(doc, "carol")).toBe("viewer");
    expect(resolveRole(doc, "dave")).toBeNull();
    expect(resolveRole(doc, null)).toBeNull();
  });
});

describe("can", () => {
  const matrix: Record<string, Record<Action, boolean>> = {
    alice: { read: true, edit: true, rename: true, share: true, delete: true },
    bob: { read: true, edit: true, rename: true, share: false, delete: false },
    carol: { read: true, edit: false, rename: false, share: false, delete: false },
    dave: { read: false, edit: false, rename: false, share: false, delete: false },
  };

  for (const [user, perms] of Object.entries(matrix)) {
    for (const [action, allowed] of Object.entries(perms)) {
      it(`${user} ${allowed ? "can" : "cannot"} ${action}`, () => {
        expect(can(resolveRole(doc, user), action as Action)).toBe(allowed);
      });
    }
  }
});
