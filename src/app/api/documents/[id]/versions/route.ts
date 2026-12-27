import { prisma } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { loadDocForAction, requireUserId } from "@/lib/docs";
import { createSnapshot } from "@/lib/versions";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  await loadDocForAction(id, userId, "read");
  const versions = await prisma.documentVersion.findMany({
    where: { documentId: id },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, reason: true, createdAt: true, content: true, createdBy: { select: { name: true } } },
  });
  return json({ versions });
});

/** Manually save a named point-in-time version. */
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  const { doc } = await loadDocForAction(id, userId, "edit");
  const v = await createSnapshot(doc, userId, "manual");
  return json({ id: v.id }, 201);
});
