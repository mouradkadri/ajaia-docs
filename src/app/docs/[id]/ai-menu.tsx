"use client";

import type { Editor } from "@tiptap/react";
import { marked } from "marked";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/toast";

const ACTIONS = [
  { id: "improve", label: "Improve writing", hint: "Rewrites the selected text" },
  { id: "fix-grammar", label: "Fix spelling and grammar", hint: "Corrects the selected text" },
  { id: "shorten", label: "Make shorter", hint: "Tightens the selected text" },
  { id: "summarize", label: "Summarize", hint: "Adds a summary of the selection, or of the whole document" },
  { id: "continue", label: "Continue writing", hint: "Writes on from the cursor" },
] as const;

type ActionId = (typeof ACTIONS)[number]["id"];

/** "✨ AI" dropdown: sends selected text (or the doc) to /api/ai and inserts the result as one undoable step. */
export function AiMenu({ editor, docId }: { editor: Editor; docId: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ActionId | null>(null);
  const toast = useToast();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ enabled: boolean }>("/api/ai").then((r) => setEnabled(r.enabled)).catch(() => setEnabled(false));
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!enabled) return null;

  async function run(action: ActionId) {
    setOpen(false);
    const { from, to, empty } = editor.state.selection;
    const doc = editor.state.doc;
    let text: string;
    if (action === "continue") text = doc.textBetween(Math.max(0, to - 4000), to, "\n\n");
    else if (empty && action === "summarize") text = doc.textBetween(0, doc.content.size, "\n\n");
    else text = doc.textBetween(from, to, "\n\n");
    if (!text.trim()) {
      toast(action === "continue" ? "Write something first" : "Select some text first", "info");
      return;
    }
    setBusy(action);
    try {
      const { result } = await api<{ result: string }>("/api/ai", { method: "POST", json: { docId, action, text } });
      const html = marked.parse(result, { async: false }) as string;
      const chain = editor.chain().focus();
      if (action === "summarize") {
        chain.insertContentAt(empty ? doc.content.size : to, `<h3>Summary</h3>${html}`).run();
      } else if (action === "continue") {
        chain.insertContentAt(to, html).run();
      } else {
        chain.insertContentAt({ from, to }, html).run();
      }
      toast("Done. Press Ctrl+Z to undo.");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy !== null}
        className="flex h-8 items-center gap-1 rounded px-2 text-sm font-medium text-accent hover:bg-accent-wash disabled:opacity-60"
      >
        {busy ? <span className="animate-pulse">Writing…</span> : <>AI assist</>}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-9 z-30 w-60 rounded border border-rule bg-paper py-1 shadow-lg">
          {ACTIONS.map((a) => (
            <button
              key={a.id}
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => run(a.id)}
              className="flex w-full flex-col items-start px-3 py-1.5 text-left hover:bg-desk"
            >
              <span className="text-sm text-ink">{a.label}</span>
              <span className="text-xs text-ink-faint">{a.hint}</span>
            </button>
          ))}
          <p className="border-t border-rule px-3 pb-1 pt-1.5 text-[11px] leading-snug text-ink-faint">Uses Google Gemini. Check the result before you share it; Ctrl+Z undoes it.</p>
        </div>
      )}
    </div>
  );
}
