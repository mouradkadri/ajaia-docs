"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import { Avatar } from "@/components/avatar";
import { RoleBadge } from "@/components/role-badge";
import { useToast } from "@/components/toast";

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

export function Dashboard({ userId }: { userId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<"owned" | "shared">("owned");
  const [data, setData] = useState<{ owned: Summary[]; shared: Summary[] } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "create" | "import">(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"updated" | "title">("updated");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setData(await api("/api/documents"));
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message);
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
      toast((e as Error).message, "error");
      setBusy(null);
    }
  }

  async function importFile(file: File) {
    if (fileRef.current) fileRef.current.value = "";
    if (!/\.(txt|md|markdown|docx)$/i.test(file.name)) {
      toast(`“${file.name}” can't be imported. Choose a .txt, .md or .docx file.`, "error");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast(`“${file.name}” is larger than 2 MB. Choose a smaller file.`, "error");
      return;
    }
    setBusy("import");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const doc = await api<{ id: string }>("/api/documents/import", { method: "POST", body: fd });
      router.push(`/docs/${doc.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(null);
    }
  }

  async function deleteDoc(doc: Summary) {
    if (!confirm(`Delete “${doc.title}” for everyone it's shared with? This can't be undone.`)) return;
    try {
      await api(`/api/documents/${doc.id}`, { method: "DELETE" });
      toast(`Deleted “${doc.title}”`);
      await load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  const q = query.trim().toLowerCase();
  const list = data
    ? data[tab]
        .filter((d) => !q || d.title.toLowerCase().includes(q) || d.owner.name.toLowerCase().includes(q))
        .sort((a, b) => (sort === "title" ? a.title.localeCompare(b.title) : b.updatedAt.localeCompare(a.updatedAt)))
    : null;

  return (
    <main id="main" className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[32px] font-semibold leading-none text-ink">Documents</h1>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy !== null}
            title="Turns a .txt, .md or .docx file (up to 2 MB) into a new document"
            className="rounded border border-rule bg-paper px-3 py-2 font-medium text-ink hover:border-ink-faint disabled:opacity-60"
          >
            {busy === "import" ? "Importing…" : "Import a file"}
          </button>
          <button onClick={createDoc} disabled={busy !== null} className="rounded bg-accent px-3.5 py-2 font-medium text-white hover:bg-accent-strong disabled:opacity-60">
            {busy === "create" ? "Creating…" : "New document"}
          </button>
        </div>
      </div>
      <p className="mt-2 text-[13px] text-ink-faint">Import accepts .txt, .md and .docx files up to 2 MB.</p>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-rule">
        <div role="tablist" aria-label="Document lists" className="flex gap-5">
          {(
            [
              ["owned", "Owned by me"],
              ["shared", "Shared with me"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`-mb-px border-b-2 pb-2.5 pt-1 font-medium ${tab === key ? "border-ink text-ink" : "border-transparent text-ink-faint hover:text-ink"}`}
            >
              {label}
              {data && <span className="ml-1.5 text-ink-faint">{data[key].length}</span>}
            </button>
          ))}
        </div>
        <div className="mb-2 flex items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title or owner"
            aria-label="Filter documents"
            className="w-56 rounded border border-rule bg-paper px-2.5 py-1.5 text-[13px] outline-none focus:border-accent"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as "updated" | "title")}
            aria-label="Sort documents"
            className="rounded border border-rule bg-paper px-2 py-1.5 text-[13px]"
          >
            <option value="updated">Recently edited</option>
            <option value="title">Title</option>
          </select>
        </div>
      </div>

      {loadError ? (
        <div role="alert" className="mt-6 rounded border border-danger/30 bg-danger-wash px-4 py-3 text-danger">
          Couldn&apos;t load your documents: {loadError}.{" "}
          <button onClick={load} className="font-medium underline">Try again</button>
        </div>
      ) : !list ? (
        <p className="py-16 text-center text-ink-faint">Loading documents…</p>
      ) : list.length === 0 ? (
        <EmptyState tab={tab} query={query} onCreate={createDoc} onImport={() => fileRef.current?.click()} />
      ) : (
        <table className="mt-2 w-full border-separate border-spacing-0 text-left">
          <thead>
            <tr className="text-[12px] text-ink-faint">
              <th scope="col" className="py-2 pl-2 font-medium">Title</th>
              <th scope="col" className="hidden py-2 font-medium md:table-cell">{tab === "owned" ? "Your access" : "Owner"}</th>
              <th scope="col" className="hidden py-2 font-medium sm:table-cell">Last edited</th>
              <th scope="col" className="w-16 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {list.map((doc) => (
              <tr key={doc.id} className="group">
                <td className="border-t border-rule py-0 pl-2">
                  <Link href={`/docs/${doc.id}`} className="flex items-center gap-3 py-3 font-serif text-[17px] text-ink group-hover:text-accent">
                    <PageGlyph />
                    <span className="truncate">{doc.title}</span>
                    {tab === "shared" && <span className="md:hidden"><RoleBadge role={doc.role} /></span>}
                  </Link>
                </td>
                <td className="hidden border-t border-rule md:table-cell">
                  {tab === "owned" ? (
                    <RoleBadge role="owner" />
                  ) : (
                    <span className="flex items-center gap-2">
                      <Avatar name={doc.owner.name} />
                      <span className="text-ink-soft">{doc.owner.name}</span>
                      <RoleBadge role={doc.role} />
                    </span>
                  )}
                </td>
                <td className="hidden border-t border-rule text-[13px] text-ink-soft sm:table-cell">
                  {formatDate(doc.updatedAt)}
                  {doc.lastEditedBy && <span className="text-ink-faint"> by {doc.lastEditedBy.id === userId ? "you" : doc.lastEditedBy.name}</span>}
                </td>
                <td className="border-t border-rule pr-2 text-right">
                  {doc.role === "owner" && (
                    <button
                      onClick={() => deleteDoc(doc)}
                      className="rounded px-2 py-1 text-[13px] text-ink-faint opacity-0 hover:bg-danger-wash hover:text-danger focus:opacity-100 group-hover:opacity-100"
                      aria-label={`Delete ${doc.title}`}
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}

function EmptyState({ tab, query, onCreate, onImport }: { tab: "owned" | "shared"; query: string; onCreate: () => void; onImport: () => void }) {
  if (query) return <p className="py-16 text-center text-ink-soft">No documents match “{query}”.</p>;
  if (tab === "shared")
    return (
      <p className="py-16 text-center text-ink-soft">
        Nothing is shared with you yet. When someone shares a document with you, it appears here.
      </p>
    );
  return (
    <div className="py-16 text-center">
      <p className="text-ink-soft">You don&apos;t own any documents yet.</p>
      <p className="mt-3 space-x-4">
        <button onClick={onCreate} className="font-medium text-accent hover:underline">Start a blank document</button>
        <button onClick={onImport} className="font-medium text-accent hover:underline">Import a file</button>
      </p>
    </div>
  );
}

function PageGlyph() {
  return (
    <svg viewBox="0 0 24 28" className="h-5 w-4 shrink-0" aria-hidden>
      <path d="M2 1h13l7 7v19H2z" fill="#fff" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M15 1v7h7" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? `Today, ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}
