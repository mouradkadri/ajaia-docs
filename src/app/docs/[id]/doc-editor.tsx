"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { Placeholder } from "@tiptap/extensions";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { RoleBadge } from "@/components/role-badge";
import { useToast } from "@/components/toast";
import { api, ApiError } from "@/lib/api-client";
import { baseExtensions } from "@/lib/editor-extensions";
import { Toolbar } from "./toolbar";
import { ShareDialog } from "./share-dialog";
import { HistoryPanel } from "./history-panel";
import { ExportMenu } from "./export-menu";
import { Outline, useDocStats } from "./outline";

type Role = "owner" | "editor" | "viewer";
type SaveState = "saved" | "dirty" | "saving" | "error" | "conflict";
type Person = { id: string; name: string; email?: string };

export interface EditorDoc {
  id: string;
  title: string;
  content: object;
  updatedAt: string;
  owner: { id: string; name: string; email: string };
  lastEditedBy: { id: string; name: string } | null;
  role: Role;
}

type Conflict = { content: object; title: string; updatedAt: string; lastEditedBy: Person | null };

const AUTOSAVE_MS = 800;
const HEARTBEAT_MS = 5000;

export function DocEditor({ user, doc }: { user: { id: string; name: string; email: string }; doc: EditorDoc }) {
  const canEdit = doc.role !== "viewer";
  const toast = useToast();
  const [title, setTitle] = useState(doc.title);
  const [savedTitle, setSavedTitle] = useState(doc.title);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<Date>(new Date(doc.updatedAt));
  const [lastEditedBy, setLastEditedBy] = useState<Person | null>(doc.lastEditedBy);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [present, setPresent] = useState<Person[]>([]);
  const [panel, setPanel] = useState<null | "share" | "history">(null);

  // Autosave machinery: one request in flight; edits during a save trigger another.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const pending = useRef(false);
  const base = useRef(doc.updatedAt); // server version our edits are based on
  const stateRef = useRef<SaveState>("saved");
  const getJSON = useRef<() => object>(() => doc.content);

  const setState = (s: SaveState) => {
    stateRef.current = s;
    setSaveState(s);
  };

  const save = useCallback(
    async (opts: { force?: boolean } = {}): Promise<void> => {
      if (stateRef.current === "conflict" && !opts.force) return;
      if (inFlight.current) {
        pending.current = true;
        return inFlight.current;
      }
      pending.current = false;
      setState("saving");
      const run = (async () => {
        try {
          const res = await api<{ updatedAt: string }>(`/api/documents/${doc.id}`, {
            method: "PATCH",
            json: { content: getJSON.current(), ...(opts.force ? {} : { baseUpdatedAt: base.current }) },
          });
          base.current = res.updatedAt;
          setLastSaved(new Date(res.updatedAt));
          setLastEditedBy({ id: user.id, name: user.name });
          setSaveError(null);
          setConflict(null);
          setState(pending.current ? "dirty" : "saved");
        } catch (e) {
          if (e instanceof ApiError && e.status === 409) {
            setConflict((e.data.current as Conflict) ?? null);
            setState("conflict");
          } else {
            setSaveError((e as Error).message);
            setState("error");
          }
        } finally {
          inFlight.current = null;
        }
      })();
      inFlight.current = run;
      await run;
      if (pending.current && stateRef.current !== "conflict") return save();
    },
    [doc.id, user.id, user.name],
  );

  const flushSave = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    if (stateRef.current === "dirty" || stateRef.current === "error") await save();
    else if (inFlight.current) await inFlight.current;
  }, [save]);

  const scheduleSave = useCallback(() => {
    if (stateRef.current === "conflict") return;
    setState("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(), AUTOSAVE_MS);
  }, [save]);

  const editor = useEditor({
    extensions: [
      ...baseExtensions,
      Placeholder.configure({ placeholder: canEdit ? "Start writing… (select text and use ✨ AI to rewrite)" : "This document is empty." }),
    ],
    content: doc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: { attributes: { class: "doc-content", "aria-label": "Document content", role: "textbox", "aria-multiline": "true" } },
    onUpdate: () => scheduleSave(),
  });
  const stats = useDocStats(editor);

  useEffect(() => {
    if (editor) getJSON.current = () => editor.getJSON();
  }, [editor]);

  /** Replace local content with a server version without triggering autosave. */
  const applyRemote = useCallback(
    (remote: { content: object; title: string; updatedAt: string }) => {
      if (!editor) return;
      const { from, to } = editor.state.selection;
      editor.commands.setContent(remote.content, { emitUpdate: false });
      const max = editor.state.doc.content.size;
      editor.commands.setTextSelection({ from: Math.min(from, max), to: Math.min(to, max) });
      base.current = remote.updatedAt;
      setLastSaved(new Date(remote.updatedAt));
      setSavedTitle(remote.title);
      setTitle(remote.title);
    },
    [editor],
  );

  // Presence heartbeat + live refresh when someone else saved and we have no local edits.
  useEffect(() => {
    if (!editor) return;
    let stopped = false;
    async function beat() {
      try {
        const r = await api<{ users: Person[]; updatedAt: string; lastEditedBy: Person | null }>(
          `/api/documents/${doc.id}/presence`,
          { method: "POST" },
        );
        if (stopped) return;
        setPresent(r.users);
        const remoteNewer = new Date(r.updatedAt).getTime() > new Date(base.current).getTime();
        if (remoteNewer && stateRef.current === "saved" && !inFlight.current) {
          const fresh = await api<{ content: object; title: string; updatedAt: string; lastEditedBy: Person | null }>(
            `/api/documents/${doc.id}`,
          );
          if (stopped || stateRef.current !== "saved") return;
          applyRemote(fresh);
          setLastEditedBy(fresh.lastEditedBy);
          if (fresh.lastEditedBy && fresh.lastEditedBy.id !== user.id) toast(`Updated with ${fresh.lastEditedBy.name}'s changes`);
        }
      } catch {
        /* transient; next beat retries */
      }
    }
    beat();
    const iv = setInterval(() => document.visibilityState === "visible" && beat(), HEARTBEAT_MS);
    const leave = () => fetch(`/api/documents/${doc.id}/presence`, { method: "DELETE", keepalive: true });
    window.addEventListener("pagehide", leave);
    return () => {
      stopped = true;
      clearInterval(iv);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [editor, doc.id, user.id, applyRemote, toast]);

  // Warn before leaving with unsaved changes; Ctrl/Cmd+S saves now.
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (stateRef.current !== "saved") e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (canEdit) flushSave().then(() => stateRef.current === "saved" && toast("Saved", "success"));
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("keydown", onKey);
    };
  }, [flushSave, canEdit, toast]);

  async function commitTitle() {
    const next = title.trim();
    if (next === savedTitle) return setTitle(savedTitle);
    if (!next) {
      toast("Title cannot be empty", "error");
      return setTitle(savedTitle);
    }
    try {
      const res = await api<{ title: string; updatedAt: string }>(`/api/documents/${doc.id}`, {
        method: "PATCH",
        json: { title: next },
      });
      setSavedTitle(res.title);
      setTitle(res.title);
      // A rename bumps updatedAt; content edits are unaffected, so advance base if we were in sync.
      if (stateRef.current === "saved") base.current = res.updatedAt;
      setLastSaved(new Date(res.updatedAt));
    } catch (e) {
      toast((e as Error).message, "error");
      setTitle(savedTitle);
    }
  }

  useEffect(() => {
    document.title = `${savedTitle} — Ajaia Docs`;
  }, [savedTitle]);

  return (
    <div className="min-h-screen bg-slate-100">
      <AppHeader user={user}>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") {
                setTitle(savedTitle);
                (e.target as HTMLInputElement).blur();
              }
            }}
            readOnly={!canEdit}
            maxLength={200}
            aria-label="Document title"
            className="min-w-0 max-w-md flex-1 truncate rounded px-2 py-1 text-base font-medium text-slate-900 outline-none hover:bg-slate-100 focus:bg-white focus:ring-2 focus:ring-blue-200 read-only:hover:bg-transparent"
          />
          <RoleBadge role={doc.role} />
          <SaveIndicator state={saveState} lastSaved={lastSaved} canEdit={canEdit} onRetry={() => save()} />
        </div>
        <PresenceStack users={present} />
        {editor && <ExportMenu editor={editor} title={savedTitle} />}
        <button
          onClick={() => setPanel(panel === "history" ? null : "history")}
          aria-pressed={panel === "history"}
          className="rounded-md px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
        >
          History
        </button>
        {doc.role === "owner" && (
          <button
            onClick={() => setPanel("share")}
            className="rounded-full bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Share
          </button>
        )}
      </AppHeader>

      {canEdit ? (
        <Toolbar editor={editor} docId={doc.id} />
      ) : (
        <div className="no-print sticky top-14 z-10 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-800">
          View only — {doc.owner.name} shared this document with you as a viewer. It updates live as others edit.
        </div>
      )}

      {conflict && (
        <div role="alert" className="no-print mx-auto mt-3 flex max-w-[816px] flex-wrap items-center gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span className="flex-1">
            <strong>{conflict.lastEditedBy?.name ?? "Someone"}</strong> saved changes while you were editing. Your latest edits are not saved yet.
          </span>
          <button
            onClick={() => {
              applyRemote(conflict);
              setConflict(null);
              setState("saved");
            }}
            className="rounded border border-amber-400 bg-white px-2 py-1 font-medium hover:bg-amber-100"
          >
            Load their version
          </button>
          <button onClick={() => save({ force: true })} className="rounded bg-amber-600 px-2 py-1 font-medium text-white hover:bg-amber-700">
            Keep mine (overwrite)
          </button>
        </div>
      )}

      {saveError && saveState === "error" && (
        <div role="alert" className="no-print mx-auto mt-3 max-w-[816px] rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Couldn&apos;t save: {saveError}.{" "}
          <button onClick={() => save()} className="font-medium underline">Retry</button>
        </div>
      )}

      <div className="flex justify-center gap-6 px-4 py-8">
        {editor && <Outline editor={editor} headings={stats.headings} />}
        <main id="main" className="w-full max-w-[816px]">
          <div className="print-page min-h-[1056px] rounded-sm bg-white px-8 py-10 shadow-sm ring-1 ring-slate-200 sm:px-16 sm:py-14">
            {editor ? <EditorContent editor={editor} /> : <p className="text-slate-400">Loading editor…</p>}
          </div>
          <p className="no-print mt-3 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
            <span>
              Owner: {doc.owner.name}
              {lastEditedBy && <> · Last edited by {lastEditedBy.id === user.id ? "you" : lastEditedBy.name}</>}
            </span>
            <span aria-live="off">
              {stats.words.toLocaleString()} words · {stats.chars.toLocaleString()} characters · {Math.max(1, Math.round(stats.words / 220))} min read
            </span>
          </p>
        </main>
        <div className="hidden w-52 shrink-0 xl:block" aria-hidden />
      </div>

      {panel === "share" && <ShareDialog docId={doc.id} ownerEmail={doc.owner.email} onClose={() => setPanel(null)} />}
      {panel === "history" && (
        <HistoryPanel
          docId={doc.id}
          canEdit={canEdit}
          onClose={() => setPanel(null)}
          flushSave={flushSave}
          onRestored={(d) => {
            applyRemote(d);
            setConflict(null);
            setState("saved");
            setLastEditedBy({ id: user.id, name: user.name });
          }}
        />
      )}
    </div>
  );
}

function PresenceStack({ users }: { users: Person[] }) {
  if (users.length === 0) return null;
  const names = users.map((u) => u.name).join(", ");
  return (
    <div className="no-print flex items-center" title={`Also here: ${names}`} aria-label={`Also viewing: ${names}`}>
      <span className="relative mr-1.5 flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <div className="flex -space-x-2">
        {users.slice(0, 4).map((u) => (
          <span key={u.id} className="rounded-full ring-2 ring-white">
            <Avatar name={u.name} />
          </span>
        ))}
      </div>
    </div>
  );
}

function SaveIndicator({
  state,
  lastSaved,
  canEdit,
  onRetry,
}: {
  state: SaveState;
  lastSaved: Date;
  canEdit: boolean;
  onRetry: () => void;
}) {
  if (!canEdit) return null;
  const text = {
    saved: `Saved ${lastSaved.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
    dirty: "Unsaved changes",
    saving: "Saving…",
    error: "Save failed",
    conflict: "Edit conflict",
  }[state];
  return (
    <span
      className={`hidden whitespace-nowrap text-xs sm:inline ${state === "error" || state === "conflict" ? "text-red-600" : "text-slate-500"}`}
      aria-live="polite"
    >
      {text}
      {state === "error" && (
        <button onClick={onRetry} className="ml-1 underline">
          retry
        </button>
      )}
    </span>
  );
}
