import { expect, test } from "@playwright/test";
import path from "node:path";
import { deleteDoc, editor, newDoc, shareWith, signedIn, uid, waitInteractive, waitSaved } from "./helpers";

test("create, rename, format, autosave and reopen keeps formatting", async ({ browser }) => {
  const { page, context } = await signedIn(browser, "alice");
  const title = `${uid()} formatting`;
  const id = await newDoc(page, title);
  const ed = editor(page);
  await ed.click();
  await page.getByLabel("Text style").selectOption({ label: "Heading" });
  await page.keyboard.type("Plan");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Control+b");
  await page.keyboard.type("bold");
  await page.keyboard.press("Control+b");
  await page.keyboard.press("Control+i");
  await page.keyboard.type(" italic");
  await page.keyboard.press("Control+i");
  await page.keyboard.press("Control+u");
  await page.keyboard.type(" underline");
  await page.keyboard.press("Control+u");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Bulleted list" }).click();
  await page.keyboard.type("first");
  await page.keyboard.press("Enter");
  await page.keyboard.type("second");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Numbered list" }).click();
  await page.keyboard.type("step one");
  await waitSaved(page);

  await page.reload();
  await expect(ed.locator("h2")).toHaveText("Plan");
  await expect(ed.locator("strong")).toHaveText("bold");
  await expect(ed.locator("em")).toHaveText(" italic");
  await expect(ed.locator("u")).toHaveText(" underline");
  await expect(ed.locator("ul > li")).toHaveCount(2);
  await expect(ed.locator("ol > li")).toHaveText("step one");
  await expect(page.getByRole("textbox", { name: "Document title" })).toHaveValue(title);

  await page.goto("/");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await deleteDoc(page, id);
  await context.close();
});

test("renaming while edits are unsaved does not cause a false conflict", async ({ browser }) => {
  const { page, context } = await signedIn(browser, "alice");
  const id = await newDoc(page, `${uid()} rename race`);
  await editor(page).click();
  await page.keyboard.type("typing before rename");
  const t = page.getByRole("textbox", { name: "Document title" });
  await t.fill("Renamed mid-edit");
  await t.press("Enter");
  await editor(page).click();
  await page.keyboard.type(" and after");
  await waitSaved(page);
  // (Next.js renders its own hidden role="alert" route announcer, so check the banner text.)
  await expect(page.getByText(/edited this document since you loaded it|in another tab or window/)).toHaveCount(0);
  await page.reload();
  await expect(editor(page)).toHaveText("typing before rename and after");
  await expect(page.getByRole("textbox", { name: "Document title" })).toHaveValue("Renamed mid-edit");
  await deleteDoc(page, id);
  await context.close();
});

test("import .docx, .md and .txt; reject unsupported files", async ({ browser }) => {
  const { page, context } = await signedIn(browser, "alice");
  const input = page.locator('input[type="file"]');

  await input.setInputFiles(path.join(__dirname, "../samples/proposal.docx"));
  await page.waitForURL(/\/docs\//);
  const docxId = page.url().split("/docs/")[1];
  const ed = editor(page);
  await expect(ed.locator("h1")).toHaveText("Project Proposal: Ajaia Docs");
  await expect(ed.locator("strong")).toHaveText("lightweight");
  await expect(ed.locator("u")).toHaveText("file import");
  await expect(ed.locator("ul > li")).toHaveCount(3);
  await expect(ed.locator("ol > li")).toHaveCount(3);

  await page.goto("/");
  await waitInteractive(page);
  await input.setInputFiles(path.join(__dirname, "../samples/meeting-notes.md"));
  await page.waitForURL(/\/docs\//);
  const mdId = page.url().split("/docs/")[1];
  await expect(ed.locator("h1")).toHaveText("Weekly Product Sync");
  await expect(ed.locator("blockquote")).toContainText("Keep scope tight");

  await page.goto("/");
  await waitInteractive(page);
  await input.setInputFiles(path.join(__dirname, "../samples/plain-notes.txt"));
  await page.waitForURL(/\/docs\//);
  const txtId = page.url().split("/docs/")[1];
  await expect(ed.locator("p").first()).toHaveText("Release checklist");

  await page.goto("/");
  await waitInteractive(page);
  await input.setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
  await expect(page.getByText(/can't be imported/)).toBeVisible();

  for (const id of [docxId, mdId, txtId]) await deleteDoc(page, id);
  await context.close();
});

test("sharing: viewer is read-only, upgrade to editor, revoke, strangers get not-found", async ({ browser }) => {
  const alice = await signedIn(browser, "alice");
  const title = `${uid()} sharing`;
  const id = await newDoc(alice.page, title);
  await editor(alice.page).click();
  await alice.page.keyboard.type("Shared content");
  await waitSaved(alice.page);
  const dialog = await shareWith(alice.page, "carol@ajaia.test", "Can view");

  const carol = await signedIn(browser, "carol");
  await carol.page.getByRole("tab", { name: /Shared with me/ }).click();
  await carol.page.getByRole("link", { name: title }).click();
  await expect(carol.page.getByText("gave you view access")).toBeVisible();
  await expect(carol.page.getByRole("toolbar", { name: "Formatting" })).toHaveCount(0);
  await expect(editor(carol.page)).toHaveAttribute("contenteditable", "false");
  await expect(carol.page.getByRole("button", { name: "Share", exact: true })).toHaveCount(0);

  await dialog.getByLabel("Permission for carol@ajaia.test").selectOption({ label: "Can edit" });
  await expect(alice.page.getByText("carol@ajaia.test can now edit")).toBeVisible();
  await carol.page.reload();
  await expect(carol.page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
  await expect(editor(carol.page)).toHaveAttribute("contenteditable", "true");

  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(alice.page.getByText("Access removed")).toBeVisible();
  await expect(carol.page.getByText("This document is no longer available")).toBeVisible({ timeout: 15_000 });

  const bob = await signedIn(browser, "bob");
  await bob.page.goto(`/docs/${id}`);
  await expect(bob.page.getByText("Document not found")).toBeVisible();

  await deleteDoc(alice.page, id);
  await Promise.all([alice.context.close(), carol.context.close(), bob.context.close()]);
});
