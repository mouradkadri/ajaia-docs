"use client";

import Link from "next/link";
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
import { Outline, WordCount } from "./outline";

type Role = "owner" | "editor" | "viewer";
type SaveState = "saved" | "dirty" | "saving" | "error" | "conflict";
type Person = { id: string; name: string; email?: string };
type Remote = { content: object; title: string; updatedAt: string; revision: number; lastEditedBy?: Person | null };

export interface EditorDoc {
  id: string;
  title: string;
  content: object;
  updatedAt: string;
  revision: number;
  owner: { id: string; name: string; email: string };
  lastEditedBy: { id: string; name: string } | null;
  role: Role;
}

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
  const [conflict, setConflict] = useState<(Remote & { message: string }) | null>(null);
  const [present, setPresent] = useState<Person[]>([]);
  const [panel, setPanel] = useState<null | "share" | "history">(null);
  const [gone, setGone] = useState(false);

  // Autosave: one request in flight; edits made during a save trigger another.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const pending = useRef(false);
  const revision = useRef(doc.revision); // content revision our edits are based on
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
          const res = await api<{ updatedAt: string; revision: number }>(`/api/documents/${doc.id}`, {
            method: "PATCH",
            json: { content: getJSON.current(), ...(opts.force ? {} : { baseRevision: revision.current }) },
          });
          revision.current = res.revision;
          setLastSaved(new Date(res.updatedAt));
          setLastEditedBy({ id: user.id, name: user.name });
          setSaveError(null);
          setConflict(null);
          setState(pending.current ? "dirty" : "saved");
        } catch (e) {
          if (e instanceof ApiError && e.status === 409 && e.data.current) {
            setConflict({ ...(e.data.current as Remote), message: e.message });
            setState("conflict");
          } else if (e instanceof ApiError && (e.status === 404 || e.status === 403)) {
            setGone(true);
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
      Placeholder.configure({ placeholder: canEdit ? "Start writing, or select text and use AI assist to rework it." : "This document is empty." }),
    ],
    content: doc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: { attributes: { class: "doc-content", "aria-label": "Document content", role: "textbox", "aria-multiline": "true" } },
    onUpdate: () => scheduleSave(),
  });

  useEffect(() => {
    if (editor) getJSON.current = () => editor.getJSON();
  }, [editor]);

  /** Replace local content with a server version without triggering autosave. */
  const applyRemote = useCallback(
    (remote: Remote) => {
      if (!editor) return;
      const { from, to } = editor.state.selection;
      editor.commands.setContent(remote.content, { emitUpdate: false });
      const max = editor.state.doc.content.size;
      editor.commands.setTextSelection({ from: Math.min(from, max), to: Math.min(to, max) });
      revision.current = remote.revision;
      setLastSaved(new Date(remote.updatedAt));
      setSavedTitle(remote.title);
      setTitle(remote.title);
      if (remote.lastEditedBy !== undefined) setLastEditedBy(remote.lastEditedBy);
    },
    [editor],
  );

  // Presence heartbeat; also pulls in other people's saves while we have no local edits.
  useEffect(() => {
    if (!editor) return;
    let stopped = false;
    async function beat() {
      try {
        const r = await api<{ users: Person[]; revision: number; updatedAt: string }>(`/api/documents/${doc.id}/presence`, {
          method: "POST",
        });
        if (stopped) return;
        setPresent(r.users);
        if (r.revision > revision.current && stateRef.current === "saved" && !inFlight.current) {
          const fresh = await api<Remote>(`/api/documents/${doc.id}`);
          if (stopped || stateRef.current !== "saved") return;
          applyRemote(fresh);
          if (fresh.lastEditedBy && fresh.lastEditedBy.id !== user.id) toast(`Updated with ${fresh.lastEditedBy.name}'s changes`);
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) setGone(true);
      }
    }
    beat();
    const iv = setInterval(() => document.visibilityState === "visible" && beat(), HEARTBEAT_MS);
    const leave = () => fetch(`/api/documents/${doc.id}/presence`, { method: "DELETE", keepalive: true }).catch(() => {});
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
      if (stateRef.current !== "saved" && !gone) e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (canEdit) flushSave().then(() => stateRef.current === "saved" && toast("Saved"));
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("keydown", onKey);
    };
  }, [flushSave, canEdit, toast, gone]);

  async function commitTitle() {
    const next = title.trim();
    if (next === savedTitle) return setTitle(savedTitle);
    if (!next) {
      toast("A document needs a title. The previous title was kept.", "error");
      return setTitle(savedTitle);
    }
    try {
      const res = await api<{ title: string; updatedAt: string }>(`/api/documents/${doc.id}`, { method: "PATCH", json: { title: next } });
      setSavedTitle(res.title);
      setTitle(res.title);
      toast("Renamed");
    } catch (e) {
      toast((e as Error).message, "error");
      setTitle(savedTitle);
    }
  }

  useEffect(() => {
    document.title = `${savedTitle} | Ajaia Docs`;
  }, [savedTitle]);

  if (gone) {
    return (
      <main id="main" className="flex min-h-screen flex-col items-center justify-center gap-3 bg-desk px-4 text-center">
        <h1 className="font-serif text-[26px] font-semibold text-ink">This document is no longer available</h1>
        <p className="max-w-md text-ink-soft">It was deleted, or the owner removed your access while you had it open.</p>
        <Link href="/" className="mt-2 rounded bg-accent px-3.5 py-2 font-medium text-white hover:bg-accent-strong">
          Back to documents
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-desk">
      <AppHeader user={user}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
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
            title={canEdit ? "Click to rename" : undefined}
            className="min-w-0 max-w-md flex-1 truncate rounded border border-transparent px-2 py-1 font-serif text-[18px] font-semibold text-ink outline-none hover:border-rule focus:border-accent read-only:hover:border-transparent"
          />
          <RoleBadge role={doc.role} />
          <SaveIndicator state={saveState} lastSaved={lastSaved} canEdit={canEdit} onRetry={() => save()} />
        </div>
        <PresenceStack users={present} />
        {editor && <ExportMenu editor={editor} title={savedTitle} />}
        <button
          onClick={() => setPanel(panel === "history" ? null : "history")}
          aria-pressed={panel === "history"}
          className={`rounded px-2.5 py-1.5 text-[13px] hover:bg-desk ${panel === "history" ? "bg-desk text-ink" : "text-ink-soft"}`}
        >
          Version history
        </button>
        {doc.role === "owner" && (
          <button onClick={() => setPanel("share")} className="rounded bg-accent px-3.5 py-1.5 text-[13px] font-medium text-white hover:bg-accent-strong">
            Share
          </button>
        )}
      </AppHeader>

      {canEdit ? (
        editor ? <Toolbar editor={editor} docId={doc.id} /> : <div className="sticky top-14 z-10 h-[41px] border-b border-rule bg-paper" />
      ) : (
        <div className="no-print sticky top-14 z-10 border-b border-rule bg-hl-soft px-4 py-2 text-center text-[13px] text-ink">
          {doc.owner.name} gave you view access. You&apos;ll see their edits as they save.
        </div>
      )}

      {conflict && (
        <div role="alert" className="no-print mx-auto mt-4 flex max-w-[860px] flex-wrap items-center gap-3 border-l-4 border-hl bg-paper px-4 py-3 text-ink shadow-sm">
          <span className="flex-1">
            <strong className="font-semibold">{conflict.message}.</strong> Your latest edits haven&apos;t been saved.
          </span>
          <button
            onClick={() => {
              applyRemote(conflict);
              setConflict(null);
              setState("saved");
            }}
            className="rounded border border-rule px-2.5 py-1 font-medium hover:bg-desk"
          >
            Use the saved version
          </button>
          <button onClick={() => save({ force: true })} className="rounded bg-ink px-2.5 py-1 font-medium text-white hover:bg-ink-soft">
            Keep my edits
          </button>
        </div>
      )}

      {saveError && saveState === "error" && (
        <div role="alert" className="no-print mx-auto mt-4 max-w-[860px] border-l-4 border-danger bg-paper px-4 py-3 text-danger shadow-sm">
          Your last edits aren&apos;t saved: {saveError}.{" "}
          <button onClick={() => save()} className="font-medium underline">Try again</button>
        </div>
      )}

      <div className="flex justify-center gap-8 px-4 py-10">
        {editor ? <Outline editor={editor} /> : <div className="hidden w-52 shrink-0 xl:block" />}
        <main id="main" className="w-full max-w-[860px]">
          <div className="sheet min-h-[1056px] px-6 py-12 sm:px-16 sm:py-16">
            {editor ? <EditorContent editor={editor} /> : <p className="text-ink-faint">Opening document…</p>}
          </div>
          <div className="no-print mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 px-1 text-[12px] text-ink-faint">
            <span>
              Owned by {doc.owner.id === user.id ? "you" : doc.owner.name}
              {lastEditedBy && `, last edited by ${lastEditedBy.id === user.id ? "you" : lastEditedBy.name}`}
            </span>
            {editor && <WordCount editor={editor} />}
          </div>
        </main>
        <div className="hidden w-52 shrink-0 xl:block" aria-hidden />
      </div>

      {panel === "share" && <ShareDialog docId={doc.id} ownerEmail={doc.owner.email} ownerName={doc.owner.name} onClose={() => setPanel(null)} />}
      {panel === "history" && (
        <HistoryPanel
          docId={doc.id}
          canEdit={canEdit}
          current={{ updatedAt: lastSaved.toISOString(), lastEditedBy: lastEditedBy?.id === user.id ? "you" : lastEditedBy?.name ?? null }}
          onClose={() => setPanel(null)}
          flushSave={flushSave}
          onRestored={(d) => {
            applyRemote({ ...d, lastEditedBy: { id: user.id, name: user.name } });
            setConflict(null);
            setState("saved");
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
    <div className="no-print flex items-center gap-2" aria-label={`Also here now: ${names}`} title={`Also here now: ${names}`}>
      <div className="flex -space-x-1.5">
        {users.slice(0, 4).map((u) => (
          <Avatar key={u.id} name={u.name} ring />
        ))}
      </div>
      {users.length > 4 && <span className="text-[12px] text-ink-faint">+{users.length - 4}</span>}
    </div>
  );
}

function SaveIndicator({ state, lastSaved, canEdit, onRetry }: { state: SaveState; lastSaved: Date; canEdit: boolean; onRetry: () => void }) {
  if (!canEdit) return null;
  const text = {
    saved: `Saved at ${lastSaved.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
    dirty: "Editing…",
    saving: "Saving…",
    error: "Not saved",
    conflict: "Not saved",
  }[state];
  return (
    <span className={`hidden whitespace-nowrap text-[12px] sm:inline ${state === "error" || state === "conflict" ? "text-danger" : "text-ink-faint"}`} aria-live="polite">
      {text}
      {state === "error" && (
        <button onClick={onRetry} className="ml-1 underline">
          Try again
        </button>
      )}
    </span>
  );
}
