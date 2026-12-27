"use client";

import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/toast";
import { Avatar } from "@/components/avatar";
import { api } from "@/lib/api-client";

type Share = { id: string; name: string; email: string; role: "VIEWER" | "EDITOR" };

export function ShareDialog({ docId, ownerEmail, ownerName, onClose }: { docId: string; ownerEmail: string; ownerName: string; onClose: () => void }) {
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Share["role"]>("EDITOR");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const dialogRef = useRef<HTMLDivElement>(null);

  // Keep keyboard focus inside the dialog and hand it back to the opener on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !dialogRef.current) return;
      const f = dialogRef.current.querySelectorAll<HTMLElement>("button, input, select");
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      opener?.focus();
    };
  }, []);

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
      toast(`${targetEmail} can now ${targetRole === "EDITOR" ? "edit" : "view"} this document`);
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
      toast("Access removed");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 px-4 pt-24" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        ref={dialogRef}
        className="w-full max-w-md rounded bg-paper p-6 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="share-title" className="font-serif text-[20px] font-semibold text-ink">Share this document</h2>
          <button onClick={onClose} aria-label="Close sharing" className="rounded p-1 text-ink-faint hover:bg-desk hover:text-ink">✕</button>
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
            placeholder="Email address"
            aria-label="Email address to share with"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-0 flex-1 rounded border border-rule px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent-wash"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Share["role"])}
            aria-label="Permission"
            className="rounded border border-rule px-2 text-sm"
          >
            <option value="EDITOR">Can edit</option>
            <option value="VIEWER">Can view</option>
          </select>
          <button disabled={busy} className="rounded bg-accent px-3 text-sm font-medium text-white hover:bg-accent-strong disabled:opacity-60">
            Share
          </button>
        </form>
        <p className="mt-1.5 text-xs text-ink-faint">People in this demo: alice@ajaia.test, bob@ajaia.test, carol@ajaia.test</p>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}

        <h3 className="mb-2 mt-6 text-[13px] font-medium text-ink-soft">People with access</h3>
        <ul className="space-y-2">
          <li className="flex items-center gap-3 text-sm">
            <Avatar name={ownerName} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-ink">{ownerName} (you)</span>
              <span className="block truncate text-xs text-ink-soft">{ownerEmail}</span>
            </span>
            <span className="text-xs text-ink-soft">Owner</span>
          </li>
          {shares === null && !error && <li className="text-sm text-ink-faint">Loading…</li>}
          {shares?.map((s) => (
            <li key={s.id} className="flex items-center gap-3 text-sm">
              <Avatar name={s.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{s.name}</span>
                <span className="block truncate text-xs text-ink-soft">{s.email}</span>
              </span>
              <select
                value={s.role}
                disabled={busy}
                aria-label={`Permission for ${s.email}`}
                onChange={(e) => grant(s.email, e.target.value as Share["role"])}
                className="rounded border border-rule px-1 py-0.5 text-xs"
              >
                <option value="EDITOR">Can edit</option>
                <option value="VIEWER">Can view</option>
              </select>
              <button
                disabled={busy}
                onClick={() => revoke(s.id)}
                className="rounded px-1.5 py-0.5 text-xs text-ink-faint hover:bg-danger-wash hover:text-danger"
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
