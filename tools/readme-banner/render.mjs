// Renders tools/readme-banner/banner.html to docs/assets/finale/banner.png at 2x (transparent corners).
// Run from the repo root: node tools/readme-banner/render.mjs [out.png]
import { chromium } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? path.join(here, "../../docs/assets/finale/banner.png");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 460 }, deviceScaleFactor: 2 });
await page.goto("file://" + path.join(here, "banner.html"));
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out, omitBackground: true });
await browser.close();
console.log("wrote", out);
