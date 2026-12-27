// Deterministic, muted ink colours per person so collaborators are easy to tell apart.
const INKS = ["#12715a", "#3b5bab", "#9a4f1c", "#7a3e8f", "#2f6f8f", "#8a6a12"];

function inkFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return INKS[h % INKS.length];
}

export function Avatar({ name, size = "sm", ring }: { name: string; size?: "sm" | "md"; ring?: boolean }) {
  const dims = size === "md" ? "h-8 w-8 text-[13px]" : "h-7 w-7 text-[11px]";
  const initials = name.split(/[\s@.]+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return (
    <span
      title={name}
      className={`flex ${dims} shrink-0 items-center justify-center rounded-full font-semibold text-white ${ring ? "ring-2 ring-hl ring-offset-2 ring-offset-paper" : ""}`}
      style={{ background: inkFor(name) }}
    >
      {initials}
    </span>
  );
}
