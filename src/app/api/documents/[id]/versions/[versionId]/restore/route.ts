import { prisma } from "@/lib/db";
import { handle, HttpError, json } from "@/lib/http";
import { loadDocForAction, requireUserId } from "@/lib/docs";
import { createSnapshot } from "@/lib/versions";

type Ctx = { params: Promise<{ id: string; versionId: string }> };

/** Restore a version. The current state is snapshotted first, so restore is itself undoable. */
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id, versionId } = await params;
  const { doc } = await loadDocForAction(id, userId, "edit");
  const version = await prisma.documentVersion.findFirst({ where: { id: versionId, documentId: id } });
  if (!version) throw new HttpError(404, "Version not found");
  await createSnapshot(doc, userId, "before-restore");
  const updated = await prisma.document.update({
    where: { id },
    data: { content: version.content ?? {}, title: version.title, lastEditedById: userId, revision: { increment: 1 } },
    select: { id: true, title: true, content: true, updatedAt: true, revision: true },
  });
  return json(updated);
});
