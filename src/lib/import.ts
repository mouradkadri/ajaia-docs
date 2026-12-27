import { generateJSON } from "@tiptap/html/server";
import { marked } from "marked";
import mammoth from "mammoth";
import { baseExtensions } from "./editor-extensions";

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB
export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export type ImportKind = "txt" | "md" | "docx";

export class ImportError extends Error {}

export function detectKind(filename: string): ImportKind | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".txt")) return "txt";
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "md";
  if (lower.endsWith(".docx")) return "docx";
  return null;
}

export function titleFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "").trim();
  return (base || "Imported document").slice(0, 200);
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Plain text: blank lines separate paragraphs, single newlines become line breaks. */
export function textToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export async function fileToHtml(kind: ImportKind, data: Buffer): Promise<string> {
  switch (kind) {
    case "txt":
      return textToHtml(data.toString("utf8"));
    case "md":
      return marked.parse(data.toString("utf8"), { async: false, gfm: true }) as string;
    case "docx": {
      try {
        const { value } = await mammoth.convertToHtml(
          { buffer: data },
          { styleMap: ["u => u"] }, // mammoth drops underline unless mapped explicitly
        );
        return value;
      } catch {
        throw new ImportError("Could not read this .docx file — is it a valid Word document?");
      }
    }
  }
}

/** HTML → TipTap JSON, keeping only what the editor schema supports. */
export function htmlToDoc(html: string) {
  const doc = generateJSON(html || "<p></p>", baseExtensions);
  if (!doc.content || doc.content.length === 0) doc.content = [{ type: "paragraph" }];
  return doc;
}

export async function importFile(filename: string, data: Buffer) {
  const kind = detectKind(filename);
  if (!kind) {
    throw new ImportError(`Unsupported file type. Supported: ${SUPPORTED_EXTENSIONS.join(", ")}`);
  }
  if (data.byteLength === 0) throw new ImportError("The file is empty");
  if (data.byteLength > MAX_IMPORT_BYTES) throw new ImportError("File is too large (max 2 MB)");
  const html = await fileToHtml(kind, data);
  return { title: titleFromFilename(filename), content: htmlToDoc(html) };
}
