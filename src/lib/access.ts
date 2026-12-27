/**
 * Access policy for documents. Pure functions so they can be unit-tested
 * without a database; every API route resolves the caller's role through here.
 */
export type Role = "owner" | "editor" | "viewer";
export type Action = "read" | "edit" | "rename" | "share" | "delete";

export interface AccessSubject {
  ownerId: string;
  shares: { userId: string; role: "VIEWER" | "EDITOR" }[];
}

export function resolveRole(doc: AccessSubject, userId: string | null | undefined): Role | null {
  if (!userId) return null;
  if (doc.ownerId === userId) return "owner";
  const share = doc.shares.find((s) => s.userId === userId);
  if (!share) return null;
  return share.role === "EDITOR" ? "editor" : "viewer";
}

const PERMISSIONS: Record<Role, readonly Action[]> = {
  owner: ["read", "edit", "rename", "share", "delete"],
  editor: ["read", "edit", "rename"],
  viewer: ["read"],
};

export function can(role: Role | null, action: Action): boolean {
  return role !== null && PERMISSIONS[role].includes(action);
}
