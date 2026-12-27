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
 * A content save is stale when the revision the client edited is not the server's
 * current content revision. Renames don't bump the revision, so they never conflict
 * with content edits. `undefined` means an explicit overwrite.
 */
export function isStaleWrite(baseRevision: number | undefined, serverRevision: number) {
  if (baseRevision === undefined) return false;
  return baseRevision !== serverRevision;
}

/** Conflict message, phrased for whoever made the newer change. */
export function conflictMessage(lastEditor: { id: string; name: string } | null, userId: string) {
  if (lastEditor?.id === userId) return "You changed this document in another tab or window";
  return `${lastEditor?.name ?? "Someone"} edited this document since you loaded it`;
}

/** True when a ProseMirror doc has no text and no non-paragraph nodes (nothing worth snapshotting). */
export function isEmptyDoc(content: unknown) {
  const c = content as { content?: { type: string; content?: unknown[] }[] } | null;
  return !c?.content?.some((n) => n.type !== "paragraph" || (n.content && n.content.length > 0));
}
