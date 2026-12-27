const LABEL = { owner: "Owner", editor: "Can edit", viewer: "View only" } as const;

/** Quiet text label; the viewer state gets the highlighter because it changes what you can do. */
export function RoleBadge({ role }: { role: "owner" | "editor" | "viewer" }) {
  return (
    <span
      className={`whitespace-nowrap rounded-sm px-1.5 py-0.5 text-xs font-medium ${
        role === "viewer" ? "bg-hl-soft text-ink" : role === "editor" ? "text-accent" : "text-ink-soft"
      }`}
    >
      {LABEL[role]}
    </span>
  );
}
