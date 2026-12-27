import StarterKit from "@tiptap/starter-kit";

/**
 * Schema shared by the browser editor and the server-side import pipeline,
 * so imported content maps onto exactly the nodes the editor can render.
 * StarterKit (v3) includes bold, italic, underline, headings, lists, etc.
 */
export const baseExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: false,
  }),
];
