"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { AiMenu } from "./ai-menu";

export function Toolbar({ editor, docId, extra }: { editor: Editor | null; docId: string; extra?: React.ReactNode }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            strike: e.isActive("strike"),
            h1: e.isActive("heading", { level: 1 }),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            quote: e.isActive("blockquote"),
            highlight: e.isActive("highlight"),
            task: e.isActive("taskList"),
            link: e.isActive("link"),
            alignCenter: e.isActive({ textAlign: "center" }),
            alignRight: e.isActive({ textAlign: "right" }),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  if (!editor || !state) return <div className="sticky top-14 z-10 h-11 border-b border-slate-200 bg-white" />;

  const chain = () => editor.chain().focus();
  const blockValue = state.h1 ? "h1" : state.h2 ? "h2" : state.h3 ? "h3" : "p";

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="sticky top-14 z-10 flex flex-wrap items-center justify-center gap-1 border-b border-slate-200 bg-white px-3 py-1.5"
    >
      <Btn label="Undo (Ctrl+Z)" onClick={() => chain().undo().run()} disabled={!state.canUndo}>↶</Btn>
      <Btn label="Redo (Ctrl+Shift+Z)" onClick={() => chain().redo().run()} disabled={!state.canRedo}>↷</Btn>
      <Sep />
      <select
        aria-label="Text style"
        value={blockValue}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "p") chain().setParagraph().run();
          else chain().setHeading({ level: Number(v[1]) as 1 | 2 | 3 }).run();
        }}
        className="h-8 rounded border border-transparent px-1 text-sm text-slate-700 hover:bg-slate-100 focus:border-blue-300 focus:outline-none"
      >
        <option value="p">Normal text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>
      <Sep />
      <Btn label="Bold (Ctrl+B)" active={state.bold} onClick={() => chain().toggleBold().run()}>
        <span className="font-bold">B</span>
      </Btn>
      <Btn label="Italic (Ctrl+I)" active={state.italic} onClick={() => chain().toggleItalic().run()}>
        <span className="font-serif italic">I</span>
      </Btn>
      <Btn label="Underline (Ctrl+U)" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
        <span className="underline">U</span>
      </Btn>
      <Btn label="Strikethrough" active={state.strike} onClick={() => chain().toggleStrike().run()}>
        <span className="line-through">S</span>
      </Btn>
      <Btn label="Highlight" active={state.highlight} onClick={() => chain().toggleHighlight().run()}>
        <span className="rounded-sm bg-yellow-200 px-0.5">H</span>
      </Btn>
      <Btn label={state.link ? "Remove link" : "Insert link"} active={state.link} onClick={() => toggleLink(editor)}>
        🔗
      </Btn>
      <Sep />
      <Btn label="Align left" active={!state.alignCenter && !state.alignRight} onClick={() => chain().setTextAlign("left").run()}>
        <AlignIcon d="M4 6h16M4 12h10M4 18h14" />
      </Btn>
      <Btn label="Align center" active={state.alignCenter} onClick={() => chain().setTextAlign("center").run()}>
        <AlignIcon d="M4 6h16M7 12h10M5 18h14" />
      </Btn>
      <Btn label="Align right" active={state.alignRight} onClick={() => chain().setTextAlign("right").run()}>
        <AlignIcon d="M4 6h16M10 12h10M6 18h14" />
      </Btn>
      <Sep />
      <Btn label="Bulleted list" active={state.bullet} onClick={() => chain().toggleBulletList().run()}>
        <ListIcon />
      </Btn>
      <Btn label="Numbered list" active={state.ordered} onClick={() => chain().toggleOrderedList().run()}>
        <span className="text-xs font-semibold">1.</span>
      </Btn>
      <Btn label="Checklist" active={state.task} onClick={() => chain().toggleTaskList().run()}>
        ☑
      </Btn>
      <Btn label="Quote" active={state.quote} onClick={() => chain().toggleBlockquote().run()}>
        ❝
      </Btn>
      <Btn label="Clear formatting" onClick={() => chain().unsetAllMarks().clearNodes().run()}>
        <span className="text-xs">Tx</span>
      </Btn>
      <Sep />
      <AiMenu editor={editor} docId={docId} />
      {extra}
    </div>
  );
}

function Btn({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded px-2 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent ${
        active ? "bg-blue-100 text-blue-800 hover:bg-blue-100" : ""
      }`}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden />;
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4" cy="6" r="1" fill="currentColor" />
      <circle cx="4" cy="12" r="1" fill="currentColor" />
      <circle cx="4" cy="18" r="1" fill="currentColor" />
    </svg>
  );
}

export function toggleLink(editor: Editor) {
  if (editor.isActive("link")) {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    return;
  }
  const url = window.prompt("Link URL", "https://");
  if (!url || url === "https://") return;
  const href = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`;
  if (editor.state.selection.empty) {
    editor.chain().focus().insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
  } else {
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  }
}

function AlignIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d={d} />
    </svg>
  );
}
