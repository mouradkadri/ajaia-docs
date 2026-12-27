"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { Placeholder } from "@tiptap/extensions";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { RoleBadge } from "@/components/role-badge";
import { api } from "@/lib/api-client";
import { baseExtensions } from "@/lib/editor-extensions";
import { Toolbar } from "./toolbar";
import { ShareDialog } from "./share-dialog";

type Role = "owner" | "editor" | "viewer";
type SaveState = "saved" | "dirty" | "saving" | "error";

export interface EditorDoc {
  id: string;
  title: string;
  content: object;
  updatedAt: string;
  owner: { id: string; name: string; email: string };
  role: Role;
}

const AUTOSAVE_MS = 800;

export function DocEditor({ user, doc }: { user: { id: string; name: string; email: string }; doc: EditorDoc }) {
  const canEdit = doc.role !== "viewer";
  const [title, setTitle] = useState(doc.title);
  const [savedTitle, setSavedTitle] = useState(doc.title);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<Date>(new Date(doc.updatedAt));
  const [shareOpen, setShareOpen] = useState(false);

  // Autosave machinery: one request in flight at a time; edits made during a
  // save trigger another save afterwards so nothing is lost.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  const pending = useRef(false);
  const getJSON = useRef<() => object>(() => doc.content);

  const save = useCallback(async () => {
    if (inFlight.current) {
      pending.current = true;
      return;
    }
    inFlight.current = true;
    pending.current = false;
    setSaveState("saving");
    try {
      const res = await api<{ updatedAt: string }>(`/api/documents/${doc.id}`, {
        method: "PATCH",
        json: { content: getJSON.current() },
      });
      setLastSaved(new Date(res.updatedAt));
      setSaveError(null);
      setSaveState(pending.current ? "dirty" : "saved");
    } catch (e) {
      setSaveError((e as Error).message);
      setSaveState("error");
    } finally {
      inFlight.current = false;
      if (pending.current) save();
    }
  }, [doc.id]);

  const scheduleSave = useCallback(() => {
    setSaveState("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, AUTOSAVE_MS);
  }, [save]);

  const editor = useEditor({
    extensions: [
      ...baseExtensions,
      Placeholder.configure({ placeholder: canEdit ? "Start writing…" : "This document is empty." }),
    ],
    content: doc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: { attributes: { class: "doc-content", "aria-label": "Document content" } },
    onUpdate: () => scheduleSave(),
  });

  useEffect(() => {
    if (editor) getJSON.current = () => editor.getJSON();
  }, [editor]);

  // Warn before leaving with unsaved changes; flush on Ctrl/Cmd+S.
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (saveState === "dirty" || saveState === "saving" || saveState === "error") e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (canEdit) {
          if (timer.current) clearTimeout(timer.current);
          save();
        }
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("keydown", onKey);
    };
  }, [saveState, save, canEdit]);

  async function commitTitle() {
    const next = title.trim();
    if (next === savedTitle) {
      setTitle(savedTitle);
      return;
    }
    if (!next) {
      setTitleError("Title cannot be empty");
      setTitle(savedTitle);
      return;
    }
    try {
      const res = await api<{ title: string; updatedAt: string }>(`/api/documents/${doc.id}`, {
        method: "PATCH",
        json: { title: next },
      });
      setSavedTitle(res.title);
      setTitle(res.title);
      setTitleError(null);
      setLastSaved(new Date(res.updatedAt));
    } catch (e) {
      setTitleError((e as Error).message);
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
          <SaveIndicator state={saveState} lastSaved={lastSaved} canEdit={canEdit} onRetry={save} />
          {titleError && <span className="text-xs text-red-600">{titleError}</span>}
        </div>
        {doc.role === "owner" && (
          <button
            onClick={() => setShareOpen(true)}
            className="rounded-full bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Share
          </button>
        )}
      </AppHeader>

      {canEdit ? (
        <Toolbar editor={editor} />
      ) : (
        <div className="sticky top-14 z-10 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-800">
          View only — {doc.owner.name} shared this document with you as a viewer.
        </div>
      )}

      {saveError && (
        <div role="alert" className="mx-auto mt-3 max-w-[816px] rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Couldn&apos;t save: {saveError}.{" "}
          <button onClick={save} className="font-medium underline">Retry</button>
        </div>
      )}

      <main className="px-4 py-8">
        <div className="mx-auto min-h-[1056px] max-w-[816px] rounded-sm bg-white px-16 py-14 shadow-sm ring-1 ring-slate-200">
          {editor ? <EditorContent editor={editor} /> : <p className="text-slate-400">Loading editor…</p>}
        </div>
        <p className="mx-auto mt-3 max-w-[816px] text-xs text-slate-400">
          Owner: {doc.owner.name} ({doc.owner.email})
        </p>
      </main>

      {shareOpen && <ShareDialog docId={doc.id} ownerEmail={doc.owner.email} onClose={() => setShareOpen(false)} />}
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
  }[state];
  return (
    <span className={`hidden whitespace-nowrap text-xs sm:inline ${state === "error" ? "text-red-600" : "text-slate-500"}`} aria-live="polite">
      {text}
      {state === "error" && (
        <button onClick={onRetry} className="ml-1 underline">
          retry
        </button>
      )}
    </span>
  );
}
