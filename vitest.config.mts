import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@data": path.resolve(__dirname, "data"),
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // tests never touch .env or the network: fixed fake secrets, fixture LLM, PGlite (DB_DRIVER is implicit: tests build their own db)
    env: { LLM_MODE: "fixture", NODE_ENV: "test", INTERNAL_SECRET: "test-secret-0123456789", DEMO_LIVE_PASSCODE: "test-pass", CALLS_ENABLED: "0", CALL_DRY_RUN: "1" },
    testTimeout: 30_000,
  },
});
