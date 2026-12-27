"use client";

import { useEditorState, type Editor } from "@tiptap/react";

/**
 * Headings + word count. Only call with a live editor: useEditorState captures the
 * editor on first render, so mounting with null would freeze the snapshot.
 */
export function useDocStats(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return { headings: [], words: 0, chars: 0 };
      const headings: { level: number; text: string; pos: number }[] = [];
      e.state.doc.descendants((node, pos) => {
        if (node.type.name === "heading" && node.textContent.trim()) {
          headings.push({ level: node.attrs.level as number, text: node.textContent, pos });
        }
      });
      const text = e.state.doc.textBetween(0, e.state.doc.content.size, " ", " ");
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      return { headings, words, chars: text.length };
    },
    equalityFn: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  }) ?? { headings: [], words: 0, chars: 0 };
}

export function WordCount({ editor }: { editor: Editor }) {
  const { words } = useDocStats(editor);
  return (
    <span>
      {words.toLocaleString()} {words === 1 ? "word" : "words"}, about {Math.max(1, Math.round(words / 220))} min to read
    </span>
  );
}

export function Outline({ editor }: { editor: Editor }) {
  const { headings } = useDocStats(editor);
  return (
    <nav aria-label="Document outline" className="no-print sticky top-32 hidden max-h-[calc(100vh-10rem)] w-52 shrink-0 self-start overflow-y-auto xl:block">
      <h2 className="mb-2 px-2 text-[13px] font-medium text-ink-soft">On this page</h2>
      {headings.length === 0 ? (
        <p className="text-xs text-ink-faint">Add headings and they will be listed here.</p>
      ) : (
        <ul className="space-y-0.5">
          {headings.map((h, i) => (
            <li key={`${h.pos}-${i}`}>
              <button
                onClick={() => {
                  editor.chain().focus().setTextSelection(h.pos + 1).run();
                  const dom = editor.view.nodeDOM(h.pos) as HTMLElement | null;
                  dom?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
                className="block w-full truncate rounded px-2 py-1 text-left text-sm text-ink-soft hover:bg-paper hover:text-ink"
                style={{ paddingLeft: `${(h.level - 1) * 12 + 8}px` }}
                title={h.text}
              >
                {h.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
