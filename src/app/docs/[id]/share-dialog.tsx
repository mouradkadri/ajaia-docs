"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/avatar";
import { api } from "@/lib/api-client";

type Share = { id: string; name: string; email: string; role: "VIEWER" | "EDITOR" };

export function ShareDialog({ docId, ownerEmail, onClose }: { docId: string; ownerEmail: string; onClose: () => void }) {
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Share["role"]>("EDITOR");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ shares: Share[] }>(`/api/documents/${docId}/shares`)
      .then((r) => setShares(r.shares))
      .catch((e) => setError(e.message));
  }, [docId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function grant(targetEmail: string, targetRole: Share["role"]) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ shares: Share[] }>(`/api/documents/${docId}/shares`, {
        method: "POST",
        json: { email: targetEmail, role: targetRole },
      });
      setShares(r.shares);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function revoke(userId: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/documents/${docId}/shares/${userId}`, { method: "DELETE" });
      setShares((s) => s?.filter((x) => x.id !== userId) ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-24" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="share-title" className="text-lg font-semibold text-slate-900">Share document</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">✕</button>
        </div>

        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await grant(email, role)) setEmail("");
          }}
        >
          <input
            type="email"
            required
            autoFocus
            placeholder="Add people by email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Share["role"])}
            aria-label="Permission"
            className="rounded-md border border-slate-300 px-2 text-sm"
          >
            <option value="EDITOR">Editor</option>
            <option value="VIEWER">Viewer</option>
          </select>
          <button disabled={busy} className="rounded-md bg-blue-600 px-3 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
            Share
          </button>
        </form>
        <p className="mt-1.5 text-xs text-slate-500">Demo users: alice@ajaia.test, bob@ajaia.test, carol@ajaia.test</p>
        {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}

        <h3 className="mb-2 mt-5 text-sm font-medium text-slate-700">People with access</h3>
        <ul className="space-y-2">
          <li className="flex items-center gap-3 text-sm">
            <Avatar name={ownerEmail} />
            <span className="flex-1 truncate text-slate-700">{ownerEmail} (you)</span>
            <span className="text-xs text-slate-500">Owner</span>
          </li>
          {shares === null && !error && <li className="text-sm text-slate-400">Loading…</li>}
          {shares?.map((s) => (
            <li key={s.id} className="flex items-center gap-3 text-sm">
              <Avatar name={s.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-800">{s.name}</span>
                <span className="block truncate text-xs text-slate-500">{s.email}</span>
              </span>
              <select
                value={s.role}
                disabled={busy}
                aria-label={`Permission for ${s.email}`}
                onChange={(e) => grant(s.email, e.target.value as Share["role"])}
                className="rounded border border-slate-200 px-1 py-0.5 text-xs"
              >
                <option value="EDITOR">Editor</option>
                <option value="VIEWER">Viewer</option>
              </select>
              <button
                disabled={busy}
                onClick={() => revoke(s.id)}
                className="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
