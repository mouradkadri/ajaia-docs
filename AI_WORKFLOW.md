# AI workflow note

> Draft written during the build. Mourad reviewed it and edited it in his own words before submitting.

## Tools used

- **Claude Code (Claude Opus) in the terminal.** I used it as a pair programmer for planning, scaffolding, writing code,
  running the tests, typecheck, lint and build, and drafting docs.
- No other code-generation tools.

## Where AI materially sped things up

- **Planning and scoping.** I turned the brief into a phased plan with time budgets and an explicit list of cuts
  (no real-time collaboration, last-write-wins saves, mocked auth) before writing any code.
- **Boilerplate across the stack.** It wrote the Prisma schema, the route handlers with zod validation, the
  session cookie handling, the TipTap toolbar and the Tailwind UI. That's a few hours of typing done in minutes,
  which left time for the parts that need judgment.
- **Tests.** It generated the role × action permission matrix and the import tests quickly.
- **Docs.** It drafted the README, this note and ARCHITECTURE.md, which I then edited.

## What I changed or rejected

- **Dependency versions.** The latest Vitest (v5, rolldown-based) failed on Windows because of a missing native binding,
  so I pinned Vitest 3. I kept Prisma on v6 instead of the newest major, which changes configuration and needs
  driver adapters. That would be risk with no product benefit inside a 4 hour timebox.
- **A `.docx` import bug that the AI-written code missed.** The first import code passed the Markdown tests, but
  a test against a *real* Word file showed that mammoth silently drops underline. I added an explicit
  `styleMap: ["u => u"]`. This is why I insist on testing against real fixtures rather than only synthetic strings.
- **A retired AI model default.** The Gemini model I first picked (`gemini-2.5-flash`) returned 404 for a new API
  key. I tested the key with a direct `curl` call before wiring it in, which surfaced this, switched the default to
  `gemini-3.5-flash-lite`, and made the model configurable through `GEMINI_MODEL`.
- **An encoding bug from an AI-run script.** One automated edit was written in the Windows code page instead of
  UTF-8, which broke an em-dash in an API route. `tsc` didn't catch it, but the Next.js compiler did, and so did the
  smoke test. I repaired the file, scanned every source file for invalid UTF-8, and forced UTF-8 for later scripted edits.
- **The server-side HTML parser.** I made the import code use `@tiptap/html/server` explicitly instead of relying on
  conditional exports to choose the Node build.
- **Typing at the DB boundary.** I replaced loose JSON types with a zod schema for the TipTap document, which also
  caps its size at about 1 MB, and cast to Prisma's JSON input type in one place instead of using `any`.
- **Access semantics.** I made "no access" return 404 instead of 403 so document ids don't leak, and I made one pure
  policy function the only place where permissions are decided.
- **Scope.** I shipped and verified the core on the live URL *before* starting any extras. For collaboration I turned
  down a CRDT (Yjs) build, which needs websockets that don't fit serverless and is a lot of risk in the time left.
  I chose optimistic concurrency plus polling presence instead: it prevents lost updates, which is the real risk.

## How I verified correctness, UX and reliability

- **API smoke scripts (52 checks)** with curl as three users, run against localhost and the live deployment.
  They cover auth, CRUD, validation, sharing (403 and 404 paths), import, stale-save 409s, presence, versions and
  restore, AI permissions, and security headers.
- **Browser tests (Playwright, 9 tests).** These found four bugs that the unit and API tests couldn't see. The
  toolbar stayed empty until the first keystroke, because TipTap's `useEditorState` captured a `null` editor. With
  Version history open, typing lost focus after one character, because an effect re-ran on every render. Renaming
  while edits were unsaved caused a false conflict, which led me to the content revision number. A deleted
  document returned 500 instead of 404 from the presence endpoint.
- **Automated tests (Vitest, 38 tests):** conflict, presence and snapshot rules, the rate limiter and AI prompt handling, plus the full permission matrix for owner, editor, viewer and stranger;
  Markdown → headings, marks and lists; a real `.docx` fixture → headings, bold, italic, underline and lists; raw HTML in
  `.txt` stays literal text; unsupported, empty, oversized and corrupt files are rejected.
- **Static checks:** `tsc --noEmit`, ESLint and `next build` are clean.
- **Manual end-to-end checks, locally and on the live URL.** I created a document, formatted it, refreshed and
  confirmed the formatting persisted. I renamed it, imported all three sample files, and shared it with Carol as a
  viewer (read-only banner, toolbar hidden). I upgraded her to editor, then revoked her access and confirmed a 404.
  I also checked that API calls from a stranger's session fail.
- **UX checks by hand:** autosave status, error banners with retry, empty states, the unsaved-changes warning,
  keyboard shortcuts.
