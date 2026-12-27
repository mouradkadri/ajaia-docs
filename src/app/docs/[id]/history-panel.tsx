"use client";

import { useEffect, useState } from "react";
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

const REASON = { auto: "Autosaved", manual: "Saved version", "before-restore": "Before restore" };

export function HistoryPanel({
  docId,
  canEdit,
  onClose,
  onRestored,
  flushSave,
}: {
  docId: string;
  canEdit: boolean;
  onClose: () => void;
  onRestored: (doc: { title: string; content: object; updatedAt: string }) => void;
  flushSave: () => Promise<void>;
}) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [selected, setSelected] = useState<Version | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function load() {
    try {
      const r = await api<{ versions: Version[] }>(`/api/documents/${docId}/versions`);
      setVersions(r.versions);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  async function saveVersion() {
    setBusy(true);
    try {
      await flushSave();
      await api(`/api/documents/${docId}/versions`, { method: "POST" });
      toast("Version saved", "success");
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function restore(v: Version) {
    if (!confirm(`Restore the version from ${new Date(v.createdAt).toLocaleString()}? The current state is kept in history.`)) return;
    setBusy(true);
    try {
      await flushSave();
      const doc = await api<{ title: string; content: object; updatedAt: string }>(
        `/api/documents/${docId}/versions/${v.id}/restore`,
        { method: "POST" },
      );
      onRestored(doc);
      toast("Version restored", "success");
      setSelected(null);
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside aria-label="Version history" className="no-print fixed bottom-0 right-0 top-14 z-30 flex w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="font-semibold text-slate-900">Version history</h2>
        <button onClick={onClose} aria-label="Close history" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">✕</button>
      </div>
      {canEdit && (
        <div className="border-b border-slate-100 px-4 py-2">
          <button onClick={saveVersion} disabled={busy} className="w-full rounded-md border border-slate-300 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            Save current version
          </button>
          <p className="mt-1 text-xs text-slate-400">Versions are also saved automatically every 5 minutes of editing.</p>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {versions === null ? (
          <p className="p-4 text-sm text-slate-400">Loading…</p>
        ) : versions.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">No versions yet. They appear as the document is edited.</p>
        ) : (
          <ul>
            {versions.map((v) => (
              <li key={v.id}>
                <button
                  onClick={() => setSelected(selected?.id === v.id ? null : v)}
                  aria-expanded={selected?.id === v.id}
                  className={`w-full border-b border-slate-50 px-4 py-2.5 text-left hover:bg-slate-50 ${selected?.id === v.id ? "bg-blue-50" : ""}`}
                >
                  <div className="text-sm font-medium text-slate-800">{new Date(v.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</div>
                  <div className="text-xs text-slate-500">
                    {REASON[v.reason] ?? v.reason} · {v.createdBy?.name ?? "Unknown"} · “{v.title}”
                  </div>
                </button>
                {selected?.id === v.id && (
                  <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <div
                      className="doc-content max-h-72 overflow-y-auto rounded border border-slate-200 bg-white p-3 text-[13px]"
                      style={{ minHeight: 0 }}
                      dangerouslySetInnerHTML={{ __html: generateHTML(v.content as never, baseExtensions) }}
                    />
                    {canEdit && (
                      <button onClick={() => restore(v)} disabled={busy} className="mt-2 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
                        Restore this version
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
