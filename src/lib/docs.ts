import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { getSessionUserId } from "./session";
import { HttpError } from "./http";
import { can, resolveRole, type Action } from "./access";

export const EMPTY_DOC: Prisma.InputJsonObject = { type: "doc", content: [{ type: "paragraph" }] };

const MAX_CONTENT_BYTES = 1_000_000;

export const tiptapDocSchema = z
  .object({ type: z.literal("doc"), content: z.array(z.record(z.string(), z.unknown())).optional() })
  .passthrough()
  .refine((d) => JSON.stringify(d).length <= MAX_CONTENT_BYTES, "document is too large (max ~1 MB)")
  .transform((d) => d as Prisma.InputJsonObject);

export const titleSchema = z
  .string()
  .trim()
  .min(1, "title cannot be empty")
  .max(200, "title is too long (max 200 characters)");

export async function requireUserId(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) throw new HttpError(401, "Not signed in");
  return userId;
}

/**
 * Load a document and enforce the access policy for `action`.
 * Users with no access get 404 so document ids don't leak.
 */
export async function loadDocForAction(id: string, userId: string, action: Action) {
  const doc = await prisma.document.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      lastEditedBy: { select: { id: true, name: true } },
      shares: { select: { userId: true, role: true } },
    },
  });
  const role = doc ? resolveRole(doc, userId) : null;
  if (!doc || !role) throw new HttpError(404, "Document not found");
  if (!can(role, action)) throw new HttpError(403, `You don't have permission to ${action} this document`);
  return { doc, role };
}
