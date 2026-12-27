"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { generateHTML } from "@tiptap/html";
import { api } from "@/lib/api-client";
import { baseExtensions } from "@/lib/editor-extensions";
import { useToast } from "@/components/toast";

type Version = {
  id: string;
  title: string;
  reason: "auto" | "manual" | "before-restore";
  createdAt: string;
  content: object;
  createdBy: { name: string } | null;
};
type Restored = { title: string; content: object; updatedAt: string; revision: number };

const REASON: Record<Version["reason"], string> = {
  auto: "Automatic snapshot",
  manual: "Saved version",
  "before-restore": "Before a restore",
};

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export function HistoryPanel({
  docId,
  canEdit,
  current,
  onClose,
  onRestored,
  flushSave,
}: {
  docId: string;
  canEdit: boolean;
  current: { updatedAt: string; lastEditedBy: string | null };
  onClose: () => void;
  onRestored: (doc: Restored) => void;
  flushSave: () => Promise<void>;
}) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const closeRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ versions: Version[] }>(`/api/documents/${docId}/versions`);
      setVersions(r.versions);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [docId]);

  useEffect(() => {
    load();
  }, [load]);

  // Focus the panel once when it opens. (Re-running this on every parent render
  // would pull focus out of the document while someone is typing.)
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    closeRef.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  async function saveVersion() {
    setBusy(true);
    try {
      await flushSave();
      await api(`/api/documents/${docId}/versions`, { method: "POST" });
      toast("Version saved");
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function restore(v: Version) {
    if (!confirm(`Restore the version from ${when(v.createdAt)}? The current text is kept in history, so you can switch back.`)) return;
    setBusy(true);
    try {
      await flushSave();
      const doc = await api<Restored>(`/api/documents/${docId}/versions/${v.id}/restore`, { method: "POST" });
      onRestored(doc);
      toast("Version restored");
      setSelected(null);
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside aria-label="Version history" className="no-print fixed bottom-0 right-0 top-14 z-30 flex w-full max-w-sm flex-col border-l border-rule bg-paper shadow-2xl">
      <div className="flex items-center justify-between border-b border-rule px-4 py-3">
        <h2 className="font-serif text-[18px] font-semibold text-ink">Version history</h2>
        <button ref={closeRef} onClick={onClose} aria-label="Close version history" className="rounded p-1 text-ink-faint hover:bg-desk hover:text-ink">
          ✕
        </button>
      </div>

      <div className="border-b border-rule bg-accent-wash px-4 py-3">
        <div className="font-medium text-ink">Current version</div>
        <div className="text-[12px] text-ink-soft">
          Saved {when(current.updatedAt)}
          {current.lastEditedBy && ` by ${current.lastEditedBy}`}
        </div>
        {canEdit && (
          <button onClick={saveVersion} disabled={busy} className="mt-2 rounded border border-accent px-2.5 py-1 text-[13px] font-medium text-accent hover:bg-paper disabled:opacity-60">
            Save a copy in history
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {error ? (
          <p role="alert" className="p-4 text-danger">
            Couldn&apos;t load history: {error}.{" "}
            <button onClick={load} className="underline">Try again</button>
          </p>
        ) : versions === null ? (
          <p className="p-4 text-ink-faint">Loading history…</p>
        ) : versions.length === 0 ? (
          <p className="p-4 text-ink-soft">
            No earlier versions yet. A snapshot is kept automatically before edits made more than 5 minutes after the last one, and
            whenever someone restores or saves a copy.
          </p>
        ) : (
          <ol aria-label="Earlier versions, newest first">
            {versions.map((v) => {
              const open = selected === v.id;
              return (
                <li key={v.id} className="border-b border-rule">
                  <button onClick={() => setSelected(open ? null : v.id)} aria-expanded={open} className={`w-full px-4 py-2.5 text-left hover:bg-desk ${open ? "bg-desk" : ""}`}>
                    <div className="font-medium text-ink">{when(v.createdAt)}</div>
                    <div className="text-[12px] text-ink-soft">
                      {REASON[v.reason] ?? v.reason}
                      {v.createdBy && `, by ${v.createdBy.name}`}
                    </div>
                  </button>
                  {open && (
                    <div className="bg-desk px-4 pb-4">
                      <p className="mb-1.5 text-[12px] text-ink-faint">Title then: {v.title}</p>
                      <div
                        className="doc-preview max-h-72 overflow-y-auto rounded-sm bg-paper p-4 shadow-sm"
                        dangerouslySetInnerHTML={{ __html: `<div class="doc-content">${generateHTML(v.content as never, baseExtensions)}</div>` }}
                      />
                      {canEdit && (
                        <button onClick={() => restore(v)} disabled={busy} className="mt-3 rounded bg-accent px-3 py-1.5 text-[13px] font-medium text-white hover:bg-accent-strong disabled:opacity-60">
                          Restore this version
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </aside>
  );
}
