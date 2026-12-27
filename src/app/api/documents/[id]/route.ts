import { z } from "zod";
import { prisma } from "@/lib/db";
import { handle, HttpError, json } from "@/lib/http";
import { loadDocForAction, requireUserId, tiptapDocSchema, titleSchema } from "@/lib/docs";
import { conflictMessage, isStaleWrite } from "@/lib/collab";
import { maybeAutoSnapshot } from "@/lib/versions";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  const { doc, role } = await loadDocForAction(id, userId, "read");
  return json({
    id: doc.id,
    title: doc.title,
    content: doc.content,
    updatedAt: doc.updatedAt,
    revision: doc.revision,
    owner: doc.owner,
    lastEditedBy: doc.lastEditedBy,
    role,
  });
});

const patchSchema = z
  .object({
    title: titleSchema.optional(),
    content: tiptapDocSchema.optional(),
    /** Content revision the client's edits are based on; omit to force-overwrite. */
    baseRevision: z.number().int().nonnegative().optional(),
  })
  .refine((b) => b.title !== undefined || b.content !== undefined, "provide title and/or content");

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  const body = patchSchema.parse(await req.json().catch(() => ({})));
  const { doc } = await loadDocForAction(id, userId, body.content !== undefined ? "edit" : "rename");
  if (body.title !== undefined) await loadDocForAction(id, userId, "rename");

  if (body.content !== undefined) {
    // Optimistic concurrency: refuse to silently overwrite someone else's newer save.
    if (isStaleWrite(body.baseRevision, doc.revision)) {
      return json(
        {
          error: conflictMessage(doc.lastEditedBy, userId),
          code: "conflict",
          current: {
            content: doc.content,
            title: doc.title,
            updatedAt: doc.updatedAt,
            revision: doc.revision,
            lastEditedBy: doc.lastEditedBy,
          },
        },
        409,
      );
    }
    await maybeAutoSnapshot(doc, userId);
  }

  // Conditional update closes the race between the check above and the write.
  const isContent = body.content !== undefined;
  const res = await prisma.document.updateMany({
    where: isContent && body.baseRevision !== undefined ? { id, revision: doc.revision } : { id },
    data: {
      title: body.title,
      ...(isContent ? { content: body.content, revision: { increment: 1 }, lastEditedById: userId } : {}),
    },
  });
  if (res.count === 0) throw new HttpError(409, "This document was just changed by someone else — reload to continue");
  const updated = await prisma.document.findUniqueOrThrow({ where: { id }, select: { id: true, title: true, updatedAt: true, revision: true } });
  return json(updated);
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  await loadDocForAction(id, userId, "delete");
  const res = await prisma.document.deleteMany({ where: { id } });
  if (res.count === 0) throw new HttpError(404, "Document not found");
  return json({ ok: true });
});
