import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";

/**
 * Schema shared by the browser editor and the server-side import pipeline,
 * so imported content maps onto exactly the nodes the editor can render.
 * StarterKit (v3) includes bold, italic, underline, strike, link, headings, lists, etc.
 */
export const baseExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: "noopener noreferrer nofollow" } },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Highlight,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
];
