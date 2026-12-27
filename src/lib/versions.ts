import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { isEmptyDoc, MAX_VERSIONS_PER_DOC, shouldSnapshot } from "./collab";

type Snap = { id: string; title: string; content: Prisma.JsonValue; updatedAt: Date };

/**
 * Snapshot the document's *current saved* state. `createdAt` is the time that state
 * was saved (doc.updatedAt), so the history timestamp matches the content shown.
 */
export async function createSnapshot(
  doc: Snap,
  userId: string,
  reason: "auto" | "manual" | "before-restore",
  createdById: string | null = userId,
) {
  const v = await prisma.documentVersion.create({
    data: { documentId: doc.id, title: doc.title, content: doc.content ?? {}, reason, createdById, createdAt: doc.updatedAt },
  });
  // Keep history bounded.
  const old = await prisma.documentVersion.findMany({
    where: { documentId: doc.id },
    orderBy: { createdAt: "desc" },
    skip: MAX_VERSIONS_PER_DOC,
    select: { id: true },
  });
  if (old.length) await prisma.documentVersion.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  return v;
}

/**
 * Before applying a content save, keep the previous saved state if the newest
 * version is older than the interval. Attributed to whoever last saved that state.
 */
export async function maybeAutoSnapshot(doc: Snap & { lastEditedById: string | null }, userId: string) {
  if (isEmptyDoc(doc.content)) return;
  const latest = await prisma.documentVersion.findFirst({
    where: { documentId: doc.id },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (shouldSnapshot(latest?.createdAt)) await createSnapshot(doc, userId, "auto", doc.lastEditedById ?? userId);
}
