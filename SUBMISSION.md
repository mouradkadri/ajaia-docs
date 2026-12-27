# Submission: Ajaia Docs

**Candidate:** Mourad Kadri
**Live app:** https://ajaia-docs-seven-topaz.vercel.app
**Source:** https://github.com/mouradkadri/ajaia-docs (the same code is also in this Drive folder)
**Walkthrough video:** see `VIDEO_URL.txt`

## Test accounts (password `demo1234` for all, or use the one-click buttons on the login page)

| User | Email | Seeded state |
|---|---|---|
| Alice Martin | alice@ajaia.test | Owns "Welcome to Ajaia Docs" |
| Bob Chen | bob@ajaia.test | **Editor** on Alice's welcome doc |
| Carol Diaz | carol@ajaia.test | No access. Use her to test **viewer** sharing |

To see the collaboration features, open the same document as Alice in one browser and as Bob in a
private window. You'll see each other's presence avatars, viewers get live refreshes, and a
conflicting save shows the conflict banner.

## What's included

| Path | Contents |
|---|---|
| `README.md` | Features, local setup, scripts, deployment |
| `ARCHITECTURE.md` | Architecture note: priorities, decisions, tradeoffs, what I cut |
| `AI_WORKFLOW.md` | AI workflow note: tools used, where AI helped, what I changed or rejected, how I verified |
| `SUBMISSION.md` | This file |
| `VIDEO_URL.txt` | Link to the walkthrough video |
| `screenshots/` | Screenshots of the main flows |
| `samples/` | `proposal.docx`, `meeting-notes.md`, `plain-notes.txt` for testing import |
| `src/`, `prisma/` | Application source, database schema and migrations, seed script |
| `src/lib/*.test.ts` | Unit tests (Vitest) |
| `e2e/` | Playwright browser tests (`npm run e2e`) and the showcase script for screenshots and video |
| `.github/workflows/ci.yml` | CI: typecheck, lint, test, build |

## Requirements checklist (brief → where it's proven)

| Brief requirement | Status | Evidence |
|---|---|---|
| Create, rename, edit in browser, save and reopen | ✅ | e2e `create, rename, format, autosave and reopen keeps formatting` |
| Bold, italic, underline, headings, bulleted and numbered lists | ✅ | same e2e test checks `h2`, `strong`, `em`, `u`, `ul`, `ol` after a reload |
| File upload into the workflow, with supported types stated | ✅ | e2e `import .docx, .md and .txt; reject unsupported files`; types listed in the UI and README |
| Owner, granting access, owned vs. shared distinction | ✅ | e2e `sharing: viewer is read-only, upgrade to editor, revoke, strangers get not-found` |
| Persistence of documents, formatting and shares | ✅ | Postgres (Neon); the reload checks in the e2e tests; smoke scripts against the live URL |
| Setup and run instructions | ✅ | README.md |
| Live deployment | ✅ | https://ajaia-docs-seven-topaz.vercel.app |
| Validation and error handling | ✅ | zod on every route; unit tests; smoke checks for 400/401/403/404/409 |
| At least one meaningful automated test | ✅ | 38 unit tests, 9 Playwright browser tests, 52 API smoke checks |
| Architecture note | ✅ | ARCHITECTURE.md |
| AI workflow note | ✅ | AI_WORKFLOW.md |
| Walkthrough video | ✅ | VIDEO_URL.txt (captioned; see note below) |
| Stretch: role-based permissions | ✅ | Editor and Viewer roles in the e2e sharing test |
| Stretch: version history | ✅ | e2e `version history: save, preview, restore, and restore is undoable` |
| Stretch: export to Markdown or PDF | ✅ | e2e `checklist, highlight, outline, word count and Markdown export`; PDF through the print dialog |
| Stretch: real-time collaboration indicators | ✅ | e2e `collaboration: presence, live updates, and conflicts instead of silent overwrites` |

**About the video:** I recorded it as a captioned screen walkthrough rather than a voice-over, because I
couldn't record audio where I was. The footage is the real app on real data, driven by a Playwright script
(`e2e/showcase.spec.ts`). The captions cover the main flow, what works, what I deprioritised, the key
decisions, and how AI supported the work. I'm happy to walk through it live on a call.

## Status

### Working end to end (verified locally and on the live URL)

**Required by the brief**
- Create, rename, edit, delete and reopen documents. Autosave includes a status indicator, retry and Ctrl+S.
- Rich text: bold, italic, underline, strikethrough, highlight, headings 1–3, bulleted, numbered and check lists, quote, links, alignment, undo/redo.
- File upload: `.txt`, `.md` and `.docx` (max 2 MB) become new editable documents with their structure kept. Other types are rejected with a clear message.
- Sharing: an owner shares by email as **Editor** or **Viewer**, and can change the role or revoke access. The dashboard has separate **Owned by me** and **Shared with me** tabs and role badges. Access is enforced on the server, and users without access get a 404.
- Persistence in Postgres (Neon). Formatting is stored losslessly as TipTap JSON.
- Validation with zod on every endpoint, with clear error messages in the UI.
- Tests: 38 unit tests, 9 Playwright browser tests that click through every flow, and two API smoke scripts (52 checks) run against localhost and the live deployment.

**Beyond the brief**
- **Collaboration:** optimistic concurrency, so a stale save gets a 409 conflict banner with *Use the saved version* or *Keep my edits*, instead of silently overwriting. Presence avatars show who else has the document open. Content refreshes live when someone else saves.
- **AI writing assistant (Gemini):** improve, fix grammar, shorten, summarize and continue. It runs server-side, only for users who can edit, is rate-limited, and each change can be undone with Ctrl+Z.
- **Version history:** automatic snapshots (at most one every 5 minutes), manual "Save a copy in history", preview, and restore. A restore first saves the current state as a version, so it can be undone. The UI shows "Last edited by".
- **Export:** Markdown, HTML, and PDF through the browser's print dialog.
- **UI/UX:** document outline sidebar, word count and reading time, dashboard search and sort, toasts.
- **Accessibility:** skip link, visible focus rings, ARIA roles and labels, `aria-live` status messages, and `prefers-reduced-motion` support.
- **Security and reliability:** CSP and security headers, rate limits on login and AI, HttpOnly signed session cookie, CI workflow.

### Incomplete or known limitations
- No true real-time co-editing (CRDT). Collaboration is near-real-time through 5 s polling plus conflict detection.
- The rate limiter keeps its counts in memory per server instance, so it isn't global on serverless.
- Authentication is mocked: seeded users only, with no signup or password reset.
- Markdown export drops underline, because Markdown has no syntax for it.

### What I'd build next with another 2–4 hours
1. Real-time co-editing with Yjs and a hosted provider (Liveblocks or PartyKit), including live cursors.
2. Comments anchored to text ranges, with resolve and reopen.
3. Run the Playwright suite in CI against a Neon branch database. It runs locally today.
4. A shared rate-limit store (Upstash Redis) and audit logging.
5. Import into an existing document, and keeping the original file as an attachment.
