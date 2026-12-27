import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  timeout: 150_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // Uses the locally installed Google Chrome (set PW_CHANNEL= to use Playwright's bundled Chromium instead).
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL ?? "chrome", viewport: { width: 1440, height: 900 } } }],
  // Tests run against a production build: `npm run build` first.
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "npx next start -p 3100", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});
