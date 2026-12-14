import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-*/**",
    "archive/**",
    "ml/**",
    "data/**",
    "drizzle/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".claude/**",
    "graft/**",
    "docs/**",
    "tools/*.mjs",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
