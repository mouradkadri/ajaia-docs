import { z } from "zod";
import { prisma } from "@/lib/db";
import { handle, HttpError, json } from "@/lib/http";
import { loadDocForAction, requireUserId } from "@/lib/docs";

type Ctx = { params: Promise<{ id: string }> };

async function listShares(documentId: string) {
  const shares = await prisma.documentShare.findMany({
    where: { documentId },
    select: { role: true, user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
  return shares.map((s) => ({ ...s.user, role: s.role }));
}

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  await loadDocForAction(id, userId, "read");
  return json({ shares: await listShares(id) });
});

const shareSchema = z.object({
  email: z.string().trim().toLowerCase().email("enter a valid email"),
  role: z.enum(["VIEWER", "EDITOR"]).default("EDITOR"),
});

/** Grant (or update) access for another user. Owner only. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const userId = await requireUserId();
  const { id } = await params;
  const { doc } = await loadDocForAction(id, userId, "share");
  const { email, role } = shareSchema.parse(await req.json().catch(() => ({})));

  const target = await prisma.user.findUnique({ where: { email } });
  if (!target) throw new HttpError(404, `No user with email ${email}`);
  if (target.id === doc.ownerId) throw new HttpError(400, "The owner already has full access");

  await prisma.documentShare.upsert({
    where: { documentId_userId: { documentId: id, userId: target.id } },
    update: { role },
    create: { documentId: id, userId: target.id, role },
  });
  return json({ shares: await listShares(id) }, 201);
});
