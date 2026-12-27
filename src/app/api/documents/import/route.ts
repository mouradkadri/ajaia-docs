import { prisma } from "@/lib/db";
import { handle, HttpError, json } from "@/lib/http";
import { requireUserId } from "@/lib/docs";
import { ImportError, importFile } from "@/lib/import";

export const runtime = "nodejs";

/** Upload a .txt / .md / .docx file and turn it into a new editable document. */
export const POST = handle(async (req: Request) => {
  const userId = await requireUserId();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") throw new HttpError(400, "Attach a file in the 'file' field");

  let parsed;
  try {
    parsed = await importFile(file.name, Buffer.from(await file.arrayBuffer()));
  } catch (err) {
    if (err instanceof ImportError) throw new HttpError(400, err.message);
    throw err;
  }
  const doc = await prisma.document.create({
    data: { title: parsed.title, content: parsed.content, ownerId: userId, lastEditedById: userId },
    select: { id: true, title: true },
  });
  return json(doc, 201);
});
