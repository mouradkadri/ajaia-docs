export function RoleBadge({ role }: { role: "owner" | "editor" | "viewer" }) {
  const styles = {
    owner: "bg-blue-50 text-blue-700 ring-blue-200",
    editor: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    viewer: "bg-amber-50 text-amber-700 ring-amber-200",
  }[role];
  const label = { owner: "Owner", editor: "Can edit", viewer: "Can view" }[role];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}>{label}</span>;
}
