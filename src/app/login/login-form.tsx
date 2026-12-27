"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";
import { Avatar } from "@/components/avatar";

const DEMO_USERS = [
  { email: "alice@ajaia.test", name: "Alice Martin", note: "Owns the welcome doc" },
  { email: "bob@ajaia.test", name: "Bob Chen", note: "Can edit Alice's welcome doc" },
  { email: "carol@ajaia.test", name: "Carol Diaz", note: "Nothing shared with her yet" },
];
const DEMO_PASSWORD = "demo1234";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function signIn(e: string, p: string) {
    setBusy(e);
    setError(null);
    try {
      await api("/api/auth/login", { method: "POST", json: { email: e, password: p } });
      window.location.href = next;
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  const field =
    "mt-1 w-full rounded border border-rule bg-paper px-3 py-2 text-[14px] outline-none focus:border-accent focus:ring-2 focus:ring-accent-wash";

  return (
    <div className="mt-8">
      <ul className="divide-y divide-rule border-y border-rule">
        {DEMO_USERS.map((u) => (
          <li key={u.email}>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => signIn(u.email, DEMO_PASSWORD)}
              className="flex w-full items-center gap-3 px-1 py-3 text-left hover:bg-desk/60 disabled:opacity-60"
            >
              <Avatar name={u.name} size="md" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-ink">{u.name}</span>
                <span className="block text-[13px] text-ink-faint">{u.note}</span>
              </span>
              <span className="text-[13px] font-medium text-accent">{busy === u.email ? "Signing in…" : "Sign in"}</span>
            </button>
          </li>
        ))}
      </ul>

      <details className="mt-6 text-[14px]">
        <summary className="cursor-pointer text-ink-soft hover:text-ink">Sign in with email and password</summary>
        <form
          className="mt-4 space-y-3"
          onSubmit={(ev) => {
            ev.preventDefault();
            signIn(email, password);
          }}
        >
          <label className="block">
            <span className="text-[13px] text-ink-soft">Email</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className="text-[13px] text-ink-soft">Password</span>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
          </label>
          <button disabled={busy !== null} className="w-full rounded bg-accent py-2 font-medium text-white hover:bg-accent-strong disabled:opacity-60">
            Sign in
          </button>
          <p className="text-[13px] text-ink-faint">Every demo account uses the password {DEMO_PASSWORD}.</p>
        </form>
      </details>
      {error && (
        <p role="alert" className="mt-4 text-[14px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
