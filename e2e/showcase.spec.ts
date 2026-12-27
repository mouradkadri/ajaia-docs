/**
 * Not a test: drives the real app to capture README screenshots and a silent demo
 * recording. Run with:  SHOWCASE=1 npx playwright test showcase
 */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { deleteDoc, editor, USERS, waitInteractive, waitSaved, type UserKey } from "./helpers";
import type { Browser } from "@playwright/test";

test.skip(!process.env.SHOWCASE, "set SHOWCASE=1 to capture screenshots and the demo video");
test.setTimeout(240_000);

const OUT = path.join(__dirname, "../screenshots");
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
const pause = (page: Page, ms = 900) => page.waitForTimeout(ms);

async function typeSlow(page: Page, text: string) {
  await page.keyboard.type(text, { delay: 28 });
}

/** A recorded session for a second participant; its video start offset is logged. */
async function recordedUser(browser: Browser, who: UserKey, dir: string, t0: number) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir, size: { width: 1440, height: 900 } } });
  const startMs = Date.now() - t0;
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByRole("button", { name: new RegExp(USERS[who]) }).click();
  await waitInteractive(page);
  return { context, page, startMs };
}

test("showcase walkthrough", async ({ browser }) => {
  fs.mkdirSync(OUT, { recursive: true });
  const videoDir = path.join(__dirname, "../demo-video");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: videoDir, size: { width: 1440, height: 900 } } });
  const page = await ctx.newPage();
  const t0 = Date.now();
  const markers: { id: string; ms: number }[] = [];
  const mark = (id: string) => markers.push({ id, ms: Date.now() - t0 });
  const created: string[] = [];

  // 1. Sign in
  mark("login");
  await page.goto("/login");
  await pause(page, 1500);
  await shot(page, "01-login");
  await page.getByRole("button", { name: /Alice Martin/ }).click();
  await waitInteractive(page);
  await pause(page);

  // 2. Import a Word file
  mark("import");
  await page.locator('input[type="file"]').setInputFiles(path.join(__dirname, "../samples/proposal.docx"));
  await page.waitForURL(/\/docs\//);
  created.push(page.url().split("/docs/")[1]);
  await expect(editor(page).locator("h1")).toBeVisible();
  await pause(page, 1500);
  await shot(page, "03-imported-docx");

  // 3. Create and write a document
  mark("create");
  await page.goto("/");
  await waitInteractive(page);
  await page.getByRole("button", { name: "New document" }).click();
  await page.waitForURL(/\/docs\//);
  const id = page.url().split("/docs/")[1];
  created.push(id);
  const title = page.getByRole("textbox", { name: "Document title" });
  await title.fill("Q3 launch plan");
  await title.press("Enter");
  await editor(page).click();
  await page.getByLabel("Text style").selectOption({ label: "Title" });
  await typeSlow(page, "Q3 launch plan");
  await page.keyboard.press("Enter");
  await typeSlow(page, "We ship the editor to the support team first. Their feedback decides what goes into the ");
  await page.keyboard.press("Control+b");
  await typeSlow(page, "October release");
  await page.keyboard.press("Control+b");
  await typeSlow(page, ", so keep this document current.");
  await page.keyboard.press("Enter");
  await page.getByLabel("Text style").selectOption({ label: "Heading" });
  await typeSlow(page, "Owners");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Checklist" }).click();
  await typeSlow(page, "Alice signs off on scope");
  await page.keyboard.press("Enter");
  await typeSlow(page, "Bob drafts the rollout email");
  await page.keyboard.press("Enter");
  await typeSlow(page, "Carol reviews before Friday");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.getByLabel("Text style").selectOption({ label: "Heading" });
  await typeSlow(page, "Risks");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Bulleted list" }).click();
  await typeSlow(page, "Import of older .doc files is not supported");
  await page.keyboard.press("Enter");
  await typeSlow(page, "Support team needs a short training session");
  await waitSaved(page);
  await page.locator('ul[data-type="taskList"] input[type="checkbox"]').first().check();
  await page.getByText("October release").dblclick();
  await page.keyboard.press("Shift+End");
  await page.getByRole("button", { name: "Highlight" }).click();
  await page.keyboard.press("Control+End");
  await waitSaved(page);
  await pause(page);
  await shot(page, "04-editor");

  // 4. AI assist
  mark("ai");
  const aiEnabled = (await (await page.request.get("/api/ai")).json()).enabled;
  if (aiEnabled) {
    await page.getByText("Support team needs a short training session").click({ clickCount: 3 });
    await page.getByRole("button", { name: "AI assist" }).click();
    await pause(page, 700);
    await shot(page, "05-ai-menu");
    await page.getByRole("menuitem", { name: /Improve writing/ }).click();
    await expect(page.getByText("Done. Press Ctrl+Z to undo.")).toBeVisible({ timeout: 30_000 });
    await waitSaved(page);
    await pause(page, 1200);
  }

  // 5. Share: Bob can edit, Carol can view
  mark("share");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = page.getByRole("dialog");
  for (const [email, role] of [["bob@ajaia.test", "Can edit"], ["carol@ajaia.test", "Can view"]] as const) {
    await dialog.getByLabel("Email address to share with").fill(email);
    await dialog.getByLabel("Permission", { exact: true }).selectOption({ label: role });
    await dialog.getByRole("button", { name: "Share", exact: true }).click();
    await expect(dialog.getByText(email, { exact: true })).toBeVisible();
    await pause(page, 600);
  }
  await shot(page, "06-share-dialog");
  await page.keyboard.press("Escape");

  // 6. Bob joins: presence + live update
  mark("presence");
  const bob = await recordedUser(browser, "bob", videoDir, t0);
  mark("bob-ready");
  await bob.page.goto(`/docs/${id}`);
  await expect(page.getByLabel(/Also here now: Bob Chen/)).toBeVisible({ timeout: 15_000 });
  await pause(bob.page, 1500);
  mark("bob-types");
  await editor(bob.page).click();
  await bob.page.keyboard.press("Control+End");
  await bob.page.keyboard.press("Enter");
  await bob.page.keyboard.type("Bob: rollout email draft is in the team folder.");
  await waitSaved(bob.page);
  await expect(editor(page)).toContainText("rollout email draft", { timeout: 15_000 });
  mark("alice-sees-bob");
  await pause(page, 1500);
  await shot(page, "07-presence-live-update");

  // 7. Carol's read-only view + shared tab
  mark("viewer");
  const carol = await recordedUser(browser, "carol", videoDir, t0);
  mark("carol-ready");
  await carol.page.getByRole("tab", { name: /Shared with me/ }).click();
  await pause(carol.page, 500);
  await carol.page.screenshot({ path: path.join(OUT, "02-dashboard-shared-with-me.png") });
  await pause(carol.page, 1200);
  mark("carol-open");
  await carol.page.goto(`/docs/${id}`);
  await expect(carol.page.getByText("gave you view access")).toBeVisible();
  await pause(carol.page, 2500);
  await pause(carol.page, 800);
  await carol.page.screenshot({ path: path.join(OUT, "08-viewer-read-only.png") });

  // 8. Conflict: Alice edits a stale copy after Bob saved
  mark("conflict");
  await page.route("**/presence", (r) => r.abort());
  await editor(bob.page).click();
  await bob.page.keyboard.press("Control+End");
  await bob.page.keyboard.type(" Updated Friday.");
  await waitSaved(bob.page);
  await editor(page).click();
  await page.keyboard.press("Control+End");
  await typeSlow(page, " Alice adds a note.");
  await expect(page.getByText("Bob Chen edited this document since you loaded it.")).toBeVisible();
  await pause(page, 1500);
  await shot(page, "09-conflict");
  await page.getByRole("button", { name: "Keep my edits" }).click();
  await waitSaved(page);
  await page.unroute("**/presence");

  // 9. Version history
  mark("history");
  await page.getByRole("button", { name: "Version history" }).click();
  const panel = page.getByRole("complementary", { name: "Version history" });
  await panel.getByRole("button", { name: "Save a copy in history" }).click();
  await expect(panel.getByText(/Saved version, by Alice Martin/)).toBeVisible();
  await panel.getByText(/Saved version, by Alice Martin/).first().click();
  await pause(page, 1200);
  await shot(page, "10-version-history");
  await panel.getByRole("button", { name: "Close version history" }).click();

  // 10. Dashboard
  mark("dashboard");
  await page.goto("/");
  await pause(page, 1200);
  await shot(page, "02-dashboard-owned");

  for (const d of created) await deleteDoc(page, d);
  const bobVideo = bob.page.video();
  const carolVideo = carol.page.video();
  await Promise.all([bob.context.close(), carol.context.close()]);
  if (bobVideo) fs.renameSync(await bobVideo.path(), path.join(videoDir, "bob.webm"));
  if (carolVideo) fs.renameSync(await carolVideo.path(), path.join(videoDir, "carol.webm"));
  mark("end");
  fs.writeFileSync(path.join(videoDir, "markers.json"), JSON.stringify({ markers, bobStartMs: bob.startMs, carolStartMs: carol.startMs }, null, 2));
  const video = page.video();
  await ctx.close();
  if (video) fs.renameSync(await video.path(), path.join(videoDir, "alice.webm"));
});
