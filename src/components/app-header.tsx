"use client";

import Link from "next/link";
import { Avatar } from "./avatar";
import { api } from "@/lib/api-client";

export function AppHeader({ user, children }: { user: { name: string; email: string }; children?: React.ReactNode }) {
  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4">
      <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">A</span>
        <span className="hidden sm:inline">Ajaia Docs</span>
      </Link>
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <div className="flex items-center gap-2">
        <Avatar name={user.name} size="md" />
        <div className="hidden text-right text-xs leading-tight md:block">
          <div className="font-medium text-slate-800">{user.name}</div>
          <div className="text-slate-500">{user.email}</div>
        </div>
        <button onClick={logout} className="ml-2 rounded-md px-2 py-1 text-sm text-slate-600 hover:bg-slate-100">
          Sign out
        </button>
      </div>
    </header>
  );
}
