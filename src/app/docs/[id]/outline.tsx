"use client";

import { useEditorState, type Editor } from "@tiptap/react";

/** Headings outline (click to jump) + live word count. */
export function useDocStats(editor: Editor | null) {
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

export function Outline({ editor, headings }: { editor: Editor; headings: { level: number; text: string; pos: number }[] }) {
  return (
    <nav aria-label="Document outline" className="no-print sticky top-32 hidden max-h-[calc(100vh-10rem)] w-52 shrink-0 overflow-y-auto xl:block">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Outline</h2>
      {headings.length === 0 ? (
        <p className="text-xs text-slate-400">Headings you add will appear here.</p>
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
                className="block w-full truncate rounded px-2 py-1 text-left text-sm text-slate-600 hover:bg-white hover:text-slate-900"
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
