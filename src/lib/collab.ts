/** Pure helpers for presence, versioning and conflict detection (unit-tested). */
export const PRESENCE_TTL_MS = 30_000;
export const SNAPSHOT_INTERVAL_MS = 5 * 60_000;
export const MAX_VERSIONS_PER_DOC = 50;

export function isPresent(lastSeen: Date, now = new Date(), ttlMs = PRESENCE_TTL_MS) {
  return now.getTime() - lastSeen.getTime() < ttlMs;
}

/** Take an automatic snapshot if there is none yet or the newest is older than the interval. */
export function shouldSnapshot(lastVersionAt: Date | null | undefined, now = new Date(), intervalMs = SNAPSHOT_INTERVAL_MS) {
  return !lastVersionAt || now.getTime() - lastVersionAt.getTime() >= intervalMs;
}

/**
 * A save is stale when the client's base version is older than what the server has.
 * Compared at millisecond precision (Postgres timestamp(3)).
 */
export function isStaleWrite(baseUpdatedAt: string | Date | undefined, serverUpdatedAt: Date) {
  if (baseUpdatedAt === undefined) return false; // explicit overwrite
  return new Date(baseUpdatedAt).getTime() !== serverUpdatedAt.getTime();
}
