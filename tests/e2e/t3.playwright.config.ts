import { defineConfig, devices } from "@playwright/test";

/**
 * T3's browser checks (panel and the live API surface). Deliberately NOT the shared config:
 * the shared config runs `global-setup.ts`, which POSTs /api/v1/demo/reset (restore seed state) to the target server before every run.
 * These specs never reset anything, so they run without that step, against any server (BASE_URL, default http://localhost:3000).
 *   npx playwright test -c tests/e2e/t3.playwright.config.ts
 */
export default defineConfig({
  testDir: ".", // relative to this file (tests/e2e)
  testMatch: /(panel|t3-surface)\.spec\.ts$/,
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
});
