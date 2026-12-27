import { expect, test } from "@playwright/test";
import { deleteDoc, editor, newDoc, shareWith, signedIn, uid, waitSaved } from "./helpers";

test("version history: save, preview, restore, and restore is undoable", async ({ browser }) => {
  const { page, context } = await signedIn(browser, "alice");
  const id = await newDoc(page, `${uid()} history`);
  await editor(page).click();
  await page.keyboard.type("First draft text");
  await waitSaved(page);

  await page.getByRole("button", { name: "Version history" }).click();
  const panel = page.getByRole("complementary", { name: "Version history" });
  await expect(panel.getByText("Current version")).toBeVisible();
  await expect(panel.getByText(/No earlier versions yet/)).toBeVisible();
  await panel.getByRole("button", { name: "Save a copy in history" }).click();
  await expect(panel.getByText(/Saved version, by Alice Martin/)).toBeVisible();
  await expect(panel.getByText(/not found/i)).toHaveCount(0);

  await editor(page).click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" then a second draft");
  await waitSaved(page);
  await expect(editor(page)).toContainText("second draft");

  await panel.getByText(/Saved version, by Alice Martin/).click();
  await expect(panel.locator(".doc-preview")).toHaveText("First draft text");
  page.once("dialog", (d) => d.accept());
  await panel.getByRole("button", { name: "Restore this version" }).click();
  await expect(page.getByText("Version restored")).toBeVisible();
  await expect(editor(page)).toHaveText("First draft text");
  await expect(panel.getByText(/Before a restore, by Alice Martin/)).toBeVisible();

  // The pre-restore snapshot holds the second draft, so the restore can be undone.
  await panel.getByText(/Before a restore/).click();
  await expect(panel.locator(".doc-preview")).toContainText("second draft");

  await page.reload();
  await expect(editor(page)).toHaveText("First draft text");
  await deleteDoc(page, id);
  await context.close();
});

test("collaboration: presence, live updates, and conflicts instead of silent overwrites", async ({ browser }) => {
  const alice = await signedIn(browser, "alice");
  const title = `${uid()} collab`;
  const id = await newDoc(alice.page, title);
  await editor(alice.page).click();
  await alice.page.keyboard.type("Alice wrote this.");
  await waitSaved(alice.page);
  await shareWith(alice.page, "bob@ajaia.test", "Can edit");
  await alice.page.keyboard.press("Escape");

  const bob = await signedIn(browser, "bob");
  await bob.page.goto(`/docs/${id}`);
  await expect(bob.page.getByLabel(/Also here now: Alice Martin/)).toBeVisible();
  await expect(alice.page.getByLabel(/Also here now: Bob Chen/)).toBeVisible({ timeout: 15_000 });

  // Live update: Bob has no local edits, so Alice's save appears in his window.
  await editor(alice.page).click();
  await alice.page.keyboard.press("Control+End");
  await alice.page.keyboard.type(" Live line.");
  await waitSaved(alice.page);
  await expect(editor(bob.page)).toContainText("Live line.", { timeout: 15_000 });

  // Conflict: Bob stops receiving updates, Alice saves, then Bob edits the stale copy.
  await bob.page.route("**/presence", (r) => r.abort());
  await editor(alice.page).click();
  await alice.page.keyboard.press("Control+End");
  await alice.page.keyboard.type(" Alice again.");
  await waitSaved(alice.page);
  await editor(bob.page).click();
  await bob.page.keyboard.press("Control+End");
  await bob.page.keyboard.type(" Bob's edit.");
  await expect(bob.page.getByText("Alice Martin edited this document since you loaded it.")).toBeVisible();
  await bob.page.getByRole("button", { name: "Keep my edits" }).click();
  await waitSaved(bob.page);
  await expect(editor(alice.page)).toContainText("Bob's edit.", { timeout: 15_000 });

  await deleteDoc(alice.page, id);
  await Promise.all([alice.context.close(), bob.context.close()]);
});

test("same user in two tabs gets an accurate conflict message", async ({ browser }) => {
  const a = await signedIn(browser, "alice");
  const id = await newDoc(a.page, `${uid()} two tabs`);
  const tab2 = await a.context.newPage();
  await tab2.goto(`/docs/${id}`);
  await tab2.route("**/presence", (r) => r.abort());
  await editor(a.page).click();
  await a.page.keyboard.type("from tab one");
  await waitSaved(a.page);
  await editor(tab2).click();
  await tab2.keyboard.type("from tab two");
  await expect(tab2.getByText("You changed this document in another tab or window.")).toBeVisible();
  await tab2.getByRole("button", { name: "Use the saved version" }).click();
  await expect(editor(tab2)).toHaveText("from tab one");
  await deleteDoc(a.page, id);
  await a.context.close();
});

test("checklist, highlight, outline, word count and Markdown export", async ({ browser }) => {
  const { page, context } = await signedIn(browser, "alice");
  const title = `${uid()} export`;
  const id = await newDoc(page, title);
  await editor(page).click();
  await page.getByLabel("Text style").selectOption({ label: "Title" });
  await page.keyboard.type("Overview");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Checklist" }).click();
  await page.keyboard.type("Ship it");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("marked words");
  await page.keyboard.press("Shift+Home");
  await page.getByRole("button", { name: "Highlight" }).click();
  await waitSaved(page);
  await expect(editor(page).locator("mark")).toHaveText("marked words");
  await expect(editor(page).locator('ul[data-type="taskList"] li')).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "Document outline" }).getByRole("button", { name: "Overview" })).toBeVisible();
  await expect(page.getByText(/^5 words/)).toBeVisible();

  await page.getByRole("button", { name: "Download" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: "Markdown (.md)" }).click()]);
  const md = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString());
  expect(md).toContain(`# ${title}`);
  expect(md).toContain("# Overview");
  expect(md).toContain("- [ ] Ship it");
  await deleteDoc(page, id);
  await context.close();
});

test("AI assist fixes grammar on a selection and Ctrl+Z undoes it", async ({ browser }) => {
  const { page, context } = await signedIn(browser, "alice");
  const enabled = (await (await page.request.get("/api/ai")).json()).enabled;
  test.skip(!enabled, "GEMINI_API_KEY not configured");
  const id = await newDoc(page, `${uid()} ai`);
  await editor(page).click();
  await page.keyboard.type("this are a sentense with two erors");
  await page.keyboard.press("Control+a");
  await page.getByRole("button", { name: "AI assist" }).click();
  await page.getByRole("menuitem", { name: /Fix spelling and grammar/ }).click();
  await expect(page.getByText("Done. Press Ctrl+Z to undo.")).toBeVisible({ timeout: 30_000 });
  await expect(editor(page)).not.toContainText("sentense");
  await editor(page).click();
  await page.keyboard.press("Control+z");
  await expect(editor(page)).toContainText("sentense");
  await deleteDoc(page, id);
  await context.close();
});
