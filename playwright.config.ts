import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Same as `pnpm demo:send` (--env-file=.env): the owner passcode and the inbox come from .env; nothing is printed.
if (existsSync(".env")) process.loadEnvFile(".env");

// E2E_PORT and E2E_OUT let two terminals run browser specs without sharing a server or a results folder (they still share the dev database: run one at a time).
const PORT = Number(process.env.E2E_PORT ?? 3100);
export default defineConfig({
  testDir: "tests/e2e",
  outputDir: process.env.E2E_OUT ?? "test-results",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: process.env.BASE_URL ?? `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: `pnpm start -p ${PORT}`, port: PORT, reuseExistingServer: true, env: { LLM_MODE: "fixture" } },
});
