import { prisma } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { loadDocForAction, requireUserId } from "@/lib/docs";
import { PRESENCE_TTL_MS } from "@/lib/collab";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Heartbeat: marks the caller as present and returns who else is here, plus the
 * document's current updatedAt so clients can detect remote changes cheaply.
 */
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  const { doc } = await loadDocForAction(id, userId, "read");
  const now = new Date();
  await prisma.documentPresence.upsert({
    where: { documentId_userId: { documentId: id, userId } },
    update: { lastSeen: now },
    create: { documentId: id, userId, lastSeen: now },
  });
  const present = await prisma.documentPresence.findMany({
    where: { documentId: id, lastSeen: { gte: new Date(now.getTime() - PRESENCE_TTL_MS) }, NOT: { userId } },
    select: { user: { select: { id: true, name: true, email: true } } },
  });
  return json({
    users: present.map((p) => p.user),
    updatedAt: doc.updatedAt,
    lastEditedBy: doc.lastEditedBy,
  });
});

/** Leave (best effort, sent on page unload). */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  await prisma.documentPresence.deleteMany({ where: { documentId: id, userId } });
  return json({ ok: true });
});
