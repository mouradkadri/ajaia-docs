import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectKind, importFile, ImportError, textToHtml, titleFromFilename } from "./import";

type Node = { type: string; attrs?: Record<string, unknown>; marks?: { type: string }[]; text?: string; content?: Node[] };

describe("detectKind / titleFromFilename", () => {
  it("accepts only supported extensions", () => {
    expect(detectKind("Notes.TXT")).toBe("txt");
    expect(detectKind("readme.md")).toBe("md");
    expect(detectKind("report.docx")).toBe("docx");
    expect(detectKind("photo.png")).toBeNull();
    expect(detectKind("legacy.doc")).toBeNull();
  });
  it("derives a title from the filename", () => {
    expect(titleFromFilename("Q3 plan.final.md")).toBe("Q3 plan.final");
    expect(titleFromFilename(".md")).toBe("Imported document");
  });
});

describe("textToHtml", () => {
  it("escapes HTML and splits paragraphs on blank lines", () => {
    expect(textToHtml("a <b>\nline2\n\nsecond")).toBe("<p>a &lt;b&gt;<br>line2</p><p>second</p>");
  });
});

describe("importFile", () => {
  it("converts markdown structure into editor nodes", async () => {
    const md = "# Title\n\nSome **bold**, *italic* text.\n\n- one\n- two\n\n1. first\n2. second\n";
    const { title, content } = await importFile("plan.md", Buffer.from(md));
    const nodes = content.content as Node[];

    expect(title).toBe("plan");
    expect(nodes[0]).toMatchObject({ type: "heading", attrs: { level: 1 } });
    const para = nodes[1].content!;
    expect(para.find((n) => n.text === "bold")?.marks).toEqual([{ type: "bold" }]);
    expect(para.find((n) => n.text === "italic")?.marks).toEqual([{ type: "italic" }]);
    expect(nodes[2].type).toBe("bulletList");
    expect(nodes[2].content).toHaveLength(2);
    expect(nodes[3].type).toBe("orderedList");
  });

  it("does not let raw HTML in text files become markup", async () => {
    const { content } = await importFile("x.txt", Buffer.from("<script>alert(1)</script>"));
    expect(JSON.stringify(content)).toContain("<script>alert(1)</script>"); // kept as literal text
    expect((content.content as Node[])[0].type).toBe("paragraph");
  });

  it("rejects unsupported, empty and oversized files", async () => {
    await expect(importFile("a.pdf", Buffer.from("x"))).rejects.toBeInstanceOf(ImportError);
    await expect(importFile("a.txt", Buffer.alloc(0))).rejects.toThrow(/empty/);
    await expect(importFile("a.txt", Buffer.alloc(2 * 1024 * 1024 + 1, 97))).rejects.toThrow(/too large/);
  });

  it("converts a real .docx (headings, marks, lists)", async () => {
    const buf = readFileSync(path.join(__dirname, "../../samples/proposal.docx"));
    const { title, content } = await importFile("proposal.docx", buf);
    const nodes = content.content as Node[];
    const types = nodes.map((n) => n.type);

    expect(title).toBe("proposal");
    expect(nodes[0]).toMatchObject({ type: "heading", attrs: { level: 1 } });
    const marks = nodes[1].content!.flatMap((n) => n.marks?.map((m) => m.type) ?? []);
    expect(marks).toEqual(expect.arrayContaining(["bold", "italic", "underline"]));
    expect(types).toContain("bulletList");
    expect(types).toContain("orderedList");
  });

  it("reports a clear error for a corrupt .docx", async () => {
    await expect(importFile("bad.docx", Buffer.from("not a zip"))).rejects.toThrow(/valid Word document/);
  });
});
