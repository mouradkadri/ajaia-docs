/**
 * Fixed-window-ish sliding log rate limiter, in memory.
 * Limitation (documented): state is per server instance, so on serverless it
 * limits bursts per warm instance rather than globally. A shared store
 * (Upstash Redis / Postgres) is the production upgrade.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();
  return {
    /** Returns {ok, retryAfterMs}. Records the hit when allowed. */
    check(key: string, now = Date.now()) {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { ok: false as const, retryAfterMs: windowMs - (now - recent[0]) };
      }
      recent.push(now);
      hits.set(key, recent);
      if (hits.size > 10_000) hits.delete(hits.keys().next().value as string);
      return { ok: true as const, retryAfterMs: 0 };
    },
  };
}
