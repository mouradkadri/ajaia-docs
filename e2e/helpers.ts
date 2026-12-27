import { expect, type Browser, type Page } from "@playwright/test";

export const USERS = { alice: "Alice Martin", bob: "Bob Chen", carol: "Carol Diaz" } as const;
export type UserKey = keyof typeof USERS;

export const uid = () => `E2E ${Date.now().toString(36)}`;

/** New isolated browser session signed in as a demo user. */
export async function signedIn(browser: Browser, who: UserKey) {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByRole("button", { name: new RegExp(USERS[who]) }).click();
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible();
  await waitInteractive(page);
  return { context, page };
}

/** The dashboard counts render only after client code has loaded data, i.e. after hydration. */
export async function waitInteractive(page: Page) {
  await expect(page.getByRole("tab", { name: /Owned by me\s*\d+/ })).toBeVisible({ timeout: 30_000 });
}

export async function newDoc(page: Page, title: string) {
  await waitInteractive(page);
  await page.getByRole("button", { name: "New document" }).click();
  await page.waitForURL(/\/docs\//);
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible({ timeout: 30_000 });
  const t = page.getByRole("textbox", { name: "Document title" });
  await t.fill(title);
  await t.press("Enter");
  await expect(page.getByText("Renamed")).toBeVisible();
  return page.url().split("/docs/")[1];
}

export const editor = (page: Page) => page.getByRole("textbox", { name: "Document content" });

export async function waitSaved(page: Page) {
  await expect(page.getByText(/^Saved at/)).toBeVisible();
}

export async function shareWith(page: Page, email: string, role: "Can edit" | "Can view") {
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email address to share with").fill(email);
  await dialog.getByLabel("Permission", { exact: true }).selectOption({ label: role });
  await dialog.getByRole("button", { name: "Share", exact: true }).click();
  // exact: the dialog's hint line also mentions every demo email.
  await expect(dialog.getByText(email, { exact: true })).toBeVisible();
  await expect(page.getByText(new RegExp(`${email} can now`))).toBeVisible();
  return dialog;
}

export async function deleteDoc(page: Page, id: string) {
  await page.request.delete(`/api/documents/${id}`);
}
