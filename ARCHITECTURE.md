# Architecture note

## What this is

A small Google-Docs-style editor built in a ~4 hour timebox. Users can create, rename, edit and delete
rich-text documents; import `.txt` / `.md` / `.docx` files as new documents; and share documents with
other users as **editors** or **viewers**. Everything is stored in Postgres and the app is one
Next.js deployment.

```
Browser (React 19 + TipTap)
   │  fetch JSON / multipart
   ▼
Next.js 15 route handlers  ── zod validation ── access policy (src/lib/access.ts)
   │  Prisma
   ▼
Postgres (Neon)   User · Document(content JSON) · DocumentShare(role)
```

## Priorities and why

1. **Editing that's pleasant to use.** This is the core of the product, so most of the time went here:
   TipTap (ProseMirror) with a toolbar for bold / italic / underline / strike, headings 1–3, bullet and
   numbered lists, quote, undo/redo, plus keyboard shortcuts. Content is stored as **TipTap JSON** rather than HTML,
   so formatting round-trips exactly and the server can validate its shape. Autosave runs ~800 ms after
   you stop typing, with only one save request at a time (edits made during a save trigger another
   save). There's a visible *Saving… / Saved / Save failed + retry* indicator, `Ctrl+S`, and a warning
   before you leave with unsaved changes.
2. **Access control that's correct by construction.** All permission decisions go through one pure
   function pair, `resolveRole(doc, userId)` → `owner | editor | viewer | null` and `can(role, action)`.
   Every API route and the document page call `loadDocForAction`, which applies that policy. Users
   with no access get **404, not 403**, so document ids don't leak. The policy is unit-tested as a
   full role × action matrix.
3. **Useful file import.** Uploading a file creates a new document. txt → paragraphs (HTML-escaped),
   Markdown → `marked`, Word → `mammoth`. Then everything goes through `@tiptap/html`'s `generateJSON`
   **with the same extension list the editor uses** (`src/lib/editor-extensions.ts`). Anything the
   editor can't render is dropped, so imports can never produce a document the editor can't open.
   Type and size (2 MB) are checked on both the client and the server.
4. **Collaboration without silent data loss** (beyond the brief). Every content save carries the
   content `revision` number it was based on. Only content saves increment it, so a rename can't make
   someone's next save look stale. (I first used `updatedAt`, and a browser test showed that renames
   caused false conflicts.) If the server has moved on, it returns 409 with the current version and
   who saved it, and the UI offers *Use the saved version* or *Keep my edits*. If the other save came
   from the same person, the message says "in another tab or window" rather than naming them. A conditional `updateMany` closes
   the race between the check and the write. A 5 s presence heartbeat shows who else has the document
   open, and when the client has no local edits it pulls in remote saves, so viewers see changes live.
5. **History and AI as safety nets.** Snapshots are throttled to at most one every 5 minutes (capped at
   50 per document), and a restore saves the current state first, so it can be undone. AI runs only on the
   server, only for users who can edit, and is rate-limited. User text is fenced as content in the prompt,
   and each result is inserted as one undoable editor step.
6. **Shipping a testable build.** It's deployed on Vercel with Neon, and seeded users make the sharing flow
   easy to test.

## Key decisions / tradeoffs

| Decision | Why | Cost |
|---|---|---|
| Next.js full-stack (route handlers) | One repo, one deploy, typed end to end | Less separation than a standalone API |
| Prisma + Neon Postgres | Real relational constraints (`@@unique(documentId,userId)`, cascades); free tier; persists across deploys | Needs a hosted DB to run locally (any Postgres works) |
| Mocked auth: seeded users + password + signed JWT cookie (`jose`, HttpOnly) | Shows real session handling without building signup/reset flows | No signup; demo password is public |
| Store ProseMirror JSON | Lossless formatting, schema-validatable | Export to other formats would need a serializer |
| Last-write-wins saves | Simple and predictable for one editor at a time | Two people editing at once can overwrite each other (see below) |
| Sharing by email to existing users | Clear intent, simple UX | No invite for unknown emails |
| Middleware only redirects; route handlers enforce auth | Defense in depth; middleware runs on edge and only verifies the JWT | — |
| Optimistic concurrency + polling presence, not a CRDT | Works on serverless (no websockets) and prevents lost updates | Not character-level real-time co-editing |
| Gemini over plain REST (no SDK), free tier | Reviewers pay nothing; one small dependency-free module | Free-tier quota; latency of ~1–2 s |
| In-memory rate limiter | No extra infrastructure | Counts are per instance on serverless; Redis is the upgrade |
| Baseline CSP with `'unsafe-inline'` scripts | Next.js inline bootstrap needs nonces otherwise | Weaker than a nonce-based CSP |

## Deliberately out of scope

- Character-level real-time co-editing and live cursors. This needs Yjs plus a websocket provider; conflict detection and presence cover the main risk for now.
- Comments and suggestion mode.
- Real authentication (signup, password reset, OAuth), organisations, link sharing.
- File attachments stored next to documents. Import converts the file and doesn't keep it.
- Mobile polish beyond a responsive layout.

## Code map

```
prisma/schema.prisma          data model
prisma/seed.ts                3 demo users + a shared welcome doc
src/lib/access.ts             role resolution + permission matrix (pure, tested)
src/lib/docs.ts               zod schemas, requireUserId, loadDocForAction
src/lib/import.ts             txt/md/docx → TipTap JSON (tested)
src/lib/collab.ts, versions.ts  conflict / presence / snapshot rules (tested)
src/lib/ai.ts                 Gemini writing assistant (prompt fencing tested)
src/lib/rate-limit.ts         sliding-window limiter (tested)
src/lib/editor-extensions.ts  editor schema shared by client and server
src/lib/session*.ts           signed-cookie session (edge-safe verify for middleware)
src/lib/http.ts               handle() wrapper: HttpError/ZodError → JSON errors
src/app/api/**                REST route handlers
src/app/page.tsx, dashboard   document list (owned / shared tabs)
src/app/docs/[id]/*           editor, toolbar, share dialog
```
