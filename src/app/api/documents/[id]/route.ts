import { z } from "zod";
import { prisma } from "@/lib/db";
import { handle, HttpError, json } from "@/lib/http";
import { loadDocForAction, requireUserId, tiptapDocSchema, titleSchema } from "@/lib/docs";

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
    owner: doc.owner,
    role,
  });
});

const patchSchema = z
  .object({ title: titleSchema.optional(), content: tiptapDocSchema.optional() })
  .refine((b) => b.title !== undefined || b.content !== undefined, "provide title and/or content");

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  const body = patchSchema.parse(await req.json().catch(() => ({})));
  if (body.content !== undefined) await loadDocForAction(id, userId, "edit");
  if (body.title !== undefined) await loadDocForAction(id, userId, "rename");
  const updated = await prisma.document.update({
    where: { id },
    data: { title: body.title, content: body.content },
    select: { id: true, title: true, updatedAt: true },
  });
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
