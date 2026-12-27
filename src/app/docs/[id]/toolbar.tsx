"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { AiMenu } from "./ai-menu";

const I = {
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  bullet: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  ordered: "M10 6h10M10 12h10M10 18h10M4 5h1.5v4M4 9h3M4 15.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.4c0 1.1-3 2-3 3.6h3",
  task: "M4 6.5 5.5 8 8 5M4 16.5 5.5 18 8 15M11 6.5h9M11 16.5h9",
  quote: "M7 7h4v4c0 3-1.5 5-4 6M14 7h4v4c0 3-1.5 5-4 6",
  clear: "M6 4h12M12 4l-3 16M4 20l16-16",
  left: "M4 6h16M4 12h10M4 18h14",
  center: "M4 6h16M7 12h10M5 18h14",
  right: "M4 6h16M10 12h10M6 18h14",
};

/** Mount only with a live editor (see useDocStats note in outline.tsx). */
export function Toolbar({ editor, docId }: { editor: Editor; docId: string }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            strike: e.isActive("strike"),
            highlight: e.isActive("highlight"),
            link: e.isActive("link"),
            h1: e.isActive("heading", { level: 1 }),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            task: e.isActive("taskList"),
            quote: e.isActive("blockquote"),
            center: e.isActive({ textAlign: "center" }),
            right: e.isActive({ textAlign: "right" }),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  if (!s) return <div className="sticky top-14 z-10 h-11 border-b border-rule bg-paper" />;

  const chain = () => editor.chain().focus();
  const block = s.h1 ? "h1" : s.h2 ? "h2" : s.h3 ? "h3" : "p";

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="no-print sticky top-14 z-10 flex flex-wrap items-center justify-center gap-0.5 border-b border-rule bg-paper px-3 py-1"
    >
      <Btn label="Undo" keys="Ctrl+Z" onClick={() => chain().undo().run()} disabled={!s.canUndo} icon={I.undo} />
      <Btn label="Redo" keys="Ctrl+Shift+Z" onClick={() => chain().redo().run()} disabled={!s.canRedo} icon={I.redo} />
      <Sep />
      <select
        aria-label="Text style"
        value={block}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "p") chain().setParagraph().run();
          else chain().setHeading({ level: Number(v[1]) as 1 | 2 | 3 }).run();
        }}
        className="h-8 w-32 rounded border border-transparent bg-transparent px-1.5 text-[13px] text-ink hover:border-rule focus:border-accent focus:outline-none"
      >
        <option value="p">Body text</option>
        <option value="h1">Title</option>
        <option value="h2">Heading</option>
        <option value="h3">Subheading</option>
      </select>
      <Sep />
      <Btn label="Bold" keys="Ctrl+B" active={s.bold} onClick={() => chain().toggleBold().run()}>
        <span className="font-serif text-[15px] font-bold">B</span>
      </Btn>
      <Btn label="Italic" keys="Ctrl+I" active={s.italic} onClick={() => chain().toggleItalic().run()}>
        <span className="font-serif text-[15px] italic">I</span>
      </Btn>
      <Btn label="Underline" keys="Ctrl+U" active={s.underline} onClick={() => chain().toggleUnderline().run()}>
        <span className="font-serif text-[15px] underline underline-offset-2">U</span>
      </Btn>
      <Btn label="Strikethrough" keys="Ctrl+Shift+S" active={s.strike} onClick={() => chain().toggleStrike().run()}>
        <span className="font-serif text-[15px] line-through">S</span>
      </Btn>
      <Btn label="Highlight" keys="Ctrl+Shift+H" active={s.highlight} onClick={() => chain().toggleHighlight().run()}>
        <span className="bg-hl px-1 font-serif text-[14px] leading-tight">ab</span>
      </Btn>
      <Btn label={s.link ? "Remove link" : "Add link"} active={s.link} onClick={() => toggleLink(editor)} icon={I.link} />
      <Sep />
      <Btn label="Align left" active={!s.center && !s.right} onClick={() => chain().setTextAlign("left").run()} icon={I.left} />
      <Btn label="Align center" active={s.center} onClick={() => chain().setTextAlign("center").run()} icon={I.center} />
      <Btn label="Align right" active={s.right} onClick={() => chain().setTextAlign("right").run()} icon={I.right} />
      <Sep />
      <Btn label="Bulleted list" keys="Ctrl+Shift+8" active={s.bullet} onClick={() => chain().toggleBulletList().run()} icon={I.bullet} />
      <Btn label="Numbered list" keys="Ctrl+Shift+7" active={s.ordered} onClick={() => chain().toggleOrderedList().run()} icon={I.ordered} />
      <Btn label="Checklist" keys="Ctrl+Shift+9" active={s.task} onClick={() => chain().toggleTaskList().run()} icon={I.task} />
      <Btn label="Quote" active={s.quote} onClick={() => chain().toggleBlockquote().run()} icon={I.quote} />
      <Btn label="Clear formatting" onClick={() => chain().unsetAllMarks().clearNodes().run()} icon={I.clear} />
      <Sep />
      <AiMenu editor={editor} docId={docId} />
    </div>
  );
}

function Btn({
  label,
  keys,
  active,
  disabled,
  onClick,
  icon,
  children,
}: {
  label: string;
  keys?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon?: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={keys ? `${label} (${keys})` : label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded px-1.5 text-ink hover:bg-desk disabled:opacity-30 disabled:hover:bg-transparent ${
        active ? "bg-hl hover:bg-hl" : ""
      }`}
    >
      {icon ? (
        <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={icon} />
        </svg>
      ) : (
        children
      )}
    </button>
  );
}

function Sep() {
  return <span className="mx-1.5 h-5 w-px bg-rule" aria-hidden />;
}

export function toggleLink(editor: Editor) {
  if (editor.isActive("link")) {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    return;
  }
  const url = window.prompt("Paste or type the link address", "https://");
  if (!url || url === "https://") return;
  const href = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`;
  if (editor.state.selection.empty) {
    editor.chain().focus().insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
  } else {
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  }
}
