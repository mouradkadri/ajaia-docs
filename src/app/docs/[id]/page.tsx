import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { loadDocForAction } from "@/lib/docs";
import { HttpError } from "@/lib/http";
import { DocEditor } from "./doc-editor";

export const dynamic = "force-dynamic";

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  try {
    const { doc, role } = await loadDocForAction(id, user.id, "read");
    return (
      <DocEditor
        user={user}
        doc={{
          id: doc.id,
          title: doc.title,
          content: doc.content as object,
          updatedAt: doc.updatedAt.toISOString(),
          revision: doc.revision,
          owner: doc.owner,
          lastEditedBy: doc.lastEditedBy,
          role,
        }}
      />
    );
  } catch (e) {
    if (e instanceof HttpError) notFound();
    throw e;
  }
}
