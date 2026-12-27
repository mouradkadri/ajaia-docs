import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  it("allows up to the limit within the window, then blocks", () => {
    const rl = createRateLimiter({ limit: 3, windowMs: 1000 });
    expect([0, 10, 20].map((t) => rl.check("ip", t).ok)).toEqual([true, true, true]);
    const blocked = rl.check("ip", 30);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBe(970);
  });
  it("frees capacity once old hits leave the window and keeps keys separate", () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 100 });
    expect(rl.check("a", 0).ok).toBe(true);
    expect(rl.check("b", 0).ok).toBe(true);
    expect(rl.check("a", 50).ok).toBe(false);
    expect(rl.check("a", 100).ok).toBe(true);
  });
});
