# Ajaia Docs

A lightweight collaborative document editor: rich-text editing with autosave, `.txt` / `.md` / `.docx`
import, and owner / editor / viewer sharing.

**Live demo:** https://ajaia-docs-seven-topaz.vercel.app

## Demo accounts

All accounts use the password **`demo1234`**. The login page also has one-click sign-in buttons.

| User | Email | Seeded state |
|---|---|---|
| Alice Martin | alice@ajaia.test | Owns "Welcome to Ajaia Docs" |
| Bob Chen | bob@ajaia.test | Has **editor** access to Alice's welcome doc |
| Carol Diaz | carol@ajaia.test | No access yet: use her to test sharing as a viewer |

**Suggested review flow:**
1. Sign in as Alice and create a document.
2. Format it, then refresh the page. The formatting is still there.
3. Rename the document, then click **Share** and add `carol@ajaia.test` as a **Viewer**.
4. Sign out and sign in as Carol. The document is under **Shared with me** and opens read-only.
5. As Alice, change Carol's role to **Editor**. Carol can now edit.
6. Import a file from `samples/` (`proposal.docx`, `meeting-notes.md`, `plain-notes.txt`).
7. **Collaboration:** open the same doc as Alice in one browser and Bob in a private window. You'll see each other's presence avatars, and saves refresh the other window. If both of you edit at once, the second save shows a conflict banner instead of overwriting.
8. **AI:** select a paragraph and choose **✨ AI → Improve writing**. Ctrl+Z undoes it.
9. **History:** open **History** to preview a version and restore it.

## Features

- **Documents:** create, rename (click the title), edit, delete (owner only), and reopen. Autosave runs about 0.8 s after you stop typing. `Ctrl+S` saves immediately. A save indicator shows the status and offers a retry if a save fails.
- **Formatting:** bold, italic, underline, strikethrough, headings 1–3, bulleted and numbered lists, quote, undo/redo, and the usual keyboard shortcuts.
- **File import:** supports **.txt, .md and .docx files up to 2 MB**. Each upload becomes a new editable document that keeps headings, bold, italic, underline and lists. Other file types are rejected with a clear message. Legacy `.doc` and PDF are **not** supported.
- **Sharing:** owners share by email with the **Editor** (read + edit + rename) or **Viewer** (read only) role. They can change a role or revoke access. The dashboard separates **My documents** from **Shared with me**, and each document shows a role badge.
- **Access control:** enforced on the server for every request. A user with no access gets a 404.

### Beyond the brief
- **Collaboration:** optimistic concurrency. Each save carries a content revision number. A stale save returns 409 and the UI offers *Use the saved version* or *Keep my edits*. Presence avatars come from a 5 s heartbeat, and the content refreshes live when others save.
- **AI writing assistant (Google Gemini):** improve, fix grammar, shorten, summarize and continue. It runs server-side with the key never sent to the browser, works only for editors, is rate-limited (20/min per user) and can be undone. If `GEMINI_API_KEY` isn't set, the menu hides itself.
- **Version history:** automatic snapshots at most every 5 minutes while editing, manual "Save version", preview, and restore. Restore first saves the current state as a version, so it can be undone. The dashboard and editor show who edited last.
- **More formatting:** checklists, highlight, links, text alignment.
- **Export:** Markdown, HTML, and PDF through the browser's print dialog (a print stylesheet prints only the page).
- **UI/UX:** heading outline sidebar, word count and reading time, dashboard search and sort, toasts.
- **Accessibility:** skip link, focus rings, ARIA roles and labels, live regions, `prefers-reduced-motion`.
- **Security:** CSP, X-Frame-Options and nosniff headers, login rate limit (10/min per IP), HttpOnly signed session cookie, CI (typecheck, lint, test, build).

## Tech stack

Next.js 15 (App Router, route handlers) · React 19 · TipTap 3 · Prisma 6 · Postgres (Neon) · zod ·
jose (JWT session cookie) · mammoth (docx) · marked (md) · turndown (md export) · Google Gemini REST · Tailwind CSS 4 · Vitest · GitHub Actions.

## Run locally

Requirements: Node 20+ and a Postgres database. A free [Neon](https://neon.tech) project works, and so
does a local Postgres.

```bash
npm install
cp .env.example .env          # fill in DATABASE_URL, DIRECT_URL, SESSION_SECRET (+ optional GEMINI_API_KEY)
npx prisma migrate deploy     # create tables
npm run db:seed               # demo users + welcome doc
npm run dev                   # http://localhost:3000
```

With a local Postgres you can set `DIRECT_URL` to the same value as `DATABASE_URL`.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm test` | 38 unit tests (Vitest): access policy matrix, import pipeline including a real .docx, conflict, presence and snapshot rules, rate limiter, AI prompt handling |
| `npm run e2e` | 9 Playwright browser tests of every flow (run `npm run build` first; it uses your local Chrome) |
| `npm run showcase` | Drives the app to regenerate `screenshots/` and the demo recording |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm run build` | Production build (`prisma generate && next build`) |
| `npm run db:migrate` | Create a new migration in development |
| `npm run db:seed` | Seed or refresh the demo data (idempotent) |

## Deployment (Vercel + Neon)

1. Push the repo to GitHub and import it in Vercel.
2. Set these environment variables: `DATABASE_URL` (Neon pooled URL), `DIRECT_URL` (Neon direct URL), `SESSION_SECRET`, and optionally `GEMINI_API_KEY` (free key from aistudio.google.com) and `GEMINI_MODEL` (default `gemini-3.5-flash-lite`).
3. Against the production database, run `npx prisma migrate deploy && npm run db:seed` once.
4. Deploy. The build runs `prisma generate` automatically.

## Docs

- [ARCHITECTURE.md](ARCHITECTURE.md): what I prioritised, the tradeoffs, and what I cut
- [AI_WORKFLOW.md](AI_WORKFLOW.md): how I used AI tools
- [SUBMISSION.md](SUBMISSION.md): what's included, plus status
