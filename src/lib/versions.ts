import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { MAX_VERSIONS_PER_DOC, shouldSnapshot } from "./collab";

type Snap = { id: string; title: string; content: Prisma.JsonValue };

export async function createSnapshot(doc: Snap, userId: string, reason: "auto" | "manual" | "before-restore") {
  const v = await prisma.documentVersion.create({
    data: { documentId: doc.id, title: doc.title, content: doc.content ?? {}, reason, createdById: userId },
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

/** Snapshot the pre-save state if the newest version is older than the interval. */
export async function maybeAutoSnapshot(doc: Snap, userId: string) {
  const latest = await prisma.documentVersion.findFirst({
    where: { documentId: doc.id },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (shouldSnapshot(latest?.createdAt)) await createSnapshot(doc, userId, "auto");
}
