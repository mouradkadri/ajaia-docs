import { prisma } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { loadDocForAction, requireUserId } from "@/lib/docs";

type Ctx = { params: Promise<{ id: string; userId: string }> };

/** Revoke a user's access. Owner only. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id, userId: targetId } = await params;
  await loadDocForAction(id, userId, "share");
  await prisma.documentShare.deleteMany({ where: { documentId: id, userId: targetId } });
  return json({ ok: true });
});
