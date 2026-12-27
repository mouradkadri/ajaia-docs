import { z } from "zod";
import { prisma } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { EMPTY_DOC, requireUserId, tiptapDocSchema, titleSchema } from "@/lib/docs";

const summarySelect = {
  id: true,
  title: true,
  updatedAt: true,
  owner: { select: { id: true, name: true, email: true } },
  lastEditedBy: { select: { id: true, name: true } },
} as const;

/** Owned documents and documents shared with the caller, newest first. */
export const GET = handle(async () => {
  const userId = await requireUserId();
  const [owned, shares] = await Promise.all([
    prisma.document.findMany({ where: { ownerId: userId }, select: summarySelect, orderBy: { updatedAt: "desc" } }),
    prisma.documentShare.findMany({
      where: { userId },
      select: { role: true, document: { select: summarySelect } },
      orderBy: { document: { updatedAt: "desc" } },
    }),
  ]);
  return json({
    owned: owned.map((d) => ({ ...d, role: "owner" as const })),
    shared: shares.map((s) => ({ ...s.document, role: s.role === "EDITOR" ? "editor" : "viewer" })),
  });
});

const createSchema = z.object({
  title: titleSchema.optional(),
  content: tiptapDocSchema.optional(),
});

export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const body = createSchema.parse(await req.json().catch(() => ({})));
  const doc = await prisma.document.create({
    data: { title: body.title ?? "Untitled document", content: body.content ?? EMPTY_DOC, ownerId: userId, lastEditedById: userId },
    select: { id: true, title: true },
  });
  return json(doc, 201);
});
