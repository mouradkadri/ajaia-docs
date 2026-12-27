"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import { RoleBadge } from "@/components/role-badge";

type Summary = {
  id: string;
  title: string;
  updatedAt: string;
  role: "owner" | "editor" | "viewer";
  owner: { id: string; name: string; email: string };
  lastEditedBy: { id: string; name: string } | null;
};

const ACCEPT = ".txt,.md,.markdown,.docx";
const MAX_BYTES = 2 * 1024 * 1024;

export function Dashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<"owned" | "shared">("owned");
  const [data, setData] = useState<{ owned: Summary[]; shared: Summary[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "create" | "import">(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"updated" | "title">("updated");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setData(await api("/api/documents"));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createDoc() {
    setBusy("create");
    try {
      const doc = await api<{ id: string }>("/api/documents", { method: "POST", json: {} });
      router.push(`/docs/${doc.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  async function importFile(file: File) {
    if (!/\.(txt|md|markdown|docx)$/i.test(file.name)) {
      setError("Unsupported file type. Please choose a .txt, .md or .docx file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("File is too large (max 2 MB).");
      return;
    }
    setBusy("import");
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const doc = await api<{ id: string }>("/api/documents/import", { method: "POST", body: fd });
      router.push(`/docs/${doc.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function deleteDoc(doc: Summary) {
    if (!confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    try {
      await api(`/api/documents/${doc.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const list = data
    ? data[tab]
        .filter((d) => {
          const q = query.trim().toLowerCase();
          return !q || d.title.toLowerCase().includes(q) || d.owner.name.toLowerCase().includes(q);
        })
        .sort((a, b) => (sort === "title" ? a.title.localeCompare(b.title) : b.updatedAt.localeCompare(a.updatedAt)))
    : null;

  return (
    <main id="main" className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Documents</h1>
          <p className="text-sm text-slate-500">Create a document, or import a .txt, .md or .docx file (max 2 MB).</p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy !== null}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {busy === "import" ? "Importing…" : "Import file"}
          </button>
          <button
            onClick={createDoc}
            disabled={busy !== null}
            className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy === "create" ? "Creating…" : "+ New document"}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 flex items-start justify-between rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-4 text-red-500 hover:text-red-700" aria-label="Dismiss">×</button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title or owner…"
          aria-label="Search documents"
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as "updated" | "title")}
          aria-label="Sort documents"
          className="rounded-md border border-slate-300 bg-white px-2 py-2 text-sm"
        >
          <option value="updated">Last edited</option>
          <option value="title">Title A–Z</option>
        </select>
      </div>

      <div className="mb-4 flex gap-1 border-b border-slate-200" role="tablist">
        {(
          [
            ["owned", "My documents"],
            ["shared", "Shared with me"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              tab === key ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {label}
            {data && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-xs text-slate-600">{data[key].length}</span>}
          </button>
        ))}
      </div>

      {!list ? (
        <p className="py-10 text-center text-sm text-slate-400">Loading…</p>
      ) : list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
          {query
            ? `No documents match “${query}”.`
            : tab === "owned"
              ? "You have no documents yet. Create one or import a file."
              : "Nothing has been shared with you yet."}
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {list.map((doc) => (
            <li key={doc.id} className="group flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
              <DocIcon />
              <Link href={`/docs/${doc.id}`} className="min-w-0 flex-1">
                <div className="truncate font-medium text-slate-900">{doc.title}</div>
                <div className="text-xs text-slate-500">
                  {doc.role === "owner" ? "Owned by you" : `Shared by ${doc.owner.name}`} · Edited {formatDate(doc.updatedAt)}
                  {doc.lastEditedBy && ` by ${doc.lastEditedBy.name}`}
                </div>
              </Link>
              <RoleBadge role={doc.role} />
              {doc.role === "owner" && (
                <button
                  onClick={() => deleteDoc(doc)}
                  className="rounded px-2 py-1 text-xs text-slate-400 opacity-0 hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
                >
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function DocIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-blue-500" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}
