"use client";

import Link from "next/link";
import { Avatar } from "./avatar";
import { Logo } from "./logo";
import { api } from "@/lib/api-client";

export function AppHeader({ user, children }: { user: { name: string; email: string }; children?: React.ReactNode }) {
  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-rule bg-paper px-4">
      <Link href="/" aria-label="All documents" className="shrink-0 rounded">
        <Logo withName={!children} />
      </Link>
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <div className="flex shrink-0 items-center gap-2 border-l border-rule pl-4">
        <Avatar name={user.name} />
        <span className="hidden text-[13px] text-ink-soft lg:inline">{user.name}</span>
        <button onClick={logout} className="rounded px-2 py-1 text-[13px] text-ink-soft hover:bg-desk hover:text-ink">
          Sign out
        </button>
      </div>
    </header>
  );
}
