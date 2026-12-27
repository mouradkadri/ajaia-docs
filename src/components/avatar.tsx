export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  const dims = size === "md" ? "h-8 w-8 text-sm" : "h-7 w-7 text-xs";
  return (
    <span className={`flex ${dims} shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700`} title={name}>
      {name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
    </span>
  );
}
