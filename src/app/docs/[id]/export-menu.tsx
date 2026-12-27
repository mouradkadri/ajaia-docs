"use client";

import type { Editor } from "@tiptap/react";
import TurndownService from "turndown";
import { useEffect, useRef, useState } from "react";

function download(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeName(title: string) {
  return title.replace(/[\\/:*?"<>|]+/g, "").trim() || "document";
}

export function toMarkdown(html: string) {
  const td = new TurndownService({ headingStyle: "atx", bulletListMarker: "-", codeBlockStyle: "fenced" });
  td.addRule("strike", { filter: ["s", "del"], replacement: (c) => `~~${c}~~` });
  td.addRule("taskItem", {
    filter: (n) => n.nodeName === "LI" && n.getAttribute("data-type") === "taskItem",
    replacement: (c, n) => `- [${(n as HTMLElement).getAttribute("data-checked") === "true" ? "x" : " "}] ${c.trim()}\n`,
  });
  return td.turndown(html);
}

export function ExportMenu({ editor, title }: { editor: Editor; title: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const items = [
    { label: "Markdown (.md)", run: () => download(`${safeName(title)}.md`, "text/markdown", `# ${title}\n\n${toMarkdown(editor.getHTML())}\n`) },
    {
      label: "Web page (.html)",
      run: () =>
        download(
          `${safeName(title)}.html`,
          "text/html",
          `<!doctype html><meta charset="utf-8"><title>${title.replace(/</g, "&lt;")}</title><body style="font-family:system-ui;max-width:720px;margin:40px auto;line-height:1.6">${editor.getHTML()}</body>`,
        ),
    },
    { label: "PDF (print)", run: () => window.print() },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="rounded-md px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
      >
        Export ▾
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-9 z-30 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {items.map((i) => (
            <button
              key={i.label}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                i.run();
              }}
              className="block w-full px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50"
            >
              {i.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
