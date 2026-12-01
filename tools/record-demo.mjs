// Records the full demo path on the live site as a 1080p video, with a visible cursor and a beat log.
// Usage: BASE=https://niryatiq-six.vercel.app node tools/record-demo.mjs
import { chromium } from "@playwright/test";
import { mkdirSync, rmSync, readdirSync, renameSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "https://niryatiq-six.vercel.app";
const OUT = "/tmp/demo-rec";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } },
  colorScheme: "light",
});
await ctx.addInitScript(() => {
  addEventListener("DOMContentLoaded", () => {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;z-index:2147483647;width:22px;height:22px;border-radius:50%;background:rgba(37,99,235,.35);border:2px solid #2563eb;pointer-events:none;transform:translate(-50%,-50%);left:-50px;top:-50px;transition:left .04s linear,top .04s linear";
    document.body.appendChild(d);
    addEventListener("mousemove", (e) => { d.style.left = e.clientX + "px"; d.style.top = e.clientY + "px"; }, true);
  });
});
const page = await ctx.newPage();
const t0 = Date.now();
const beats = [];
const beat = (name) => { const s = ((Date.now() - t0) / 1000).toFixed(1); beats.push({ at: Number(s), name }); console.log(s.padStart(6), name); };
const wait = (ms) => page.waitForTimeout(ms);
let mx = 960, my = 540;
async function glide(loc) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const tx = b.x + b.width / 2, ty = b.y + b.height / 2;
  const steps = 28;
  for (let i = 1; i <= steps; i++) {
    const k = i / steps, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    await page.mouse.move(mx + (tx - mx) * e, my + (ty - my) * e);
    await wait(14);
  }
  mx = tx; my = ty;
}
const click = async (loc) => { await glide(loc); await wait(250); await loc.click(); };
async function scrollTo(y, ms = 1400) {
  await page.evaluate(([to, dur]) => new Promise((res) => {
    const from = scrollY, t0 = performance.now();
    const f = (t) => { const k = Math.min(1, (t - t0) / dur), e = k * k * (3 - 2 * k); window.scrollTo(0, from + (to - from) * e); k < 1 ? requestAnimationFrame(f) : res(); };
    requestAnimationFrame(f);
  }), [y, ms]);
}
const type = async (loc, text, delay = 85) => { await click(loc); await loc.pressSequentially(text, { delay }); };

beat("home: hero");
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await wait(4500);
beat("click Check a shipment");
await click(page.getByRole("link", { name: "Check a shipment" }).first());
await page.waitForURL(/\/start$/);
await wait(1200);

beat("start: type product in Hindi");
await type(page.getByRole("textbox", { name: "Product", exact: true }), "सूती टी-शर्ट, निटेड", 110);
await wait(600);
await glide(page.getByLabel("Destination", { exact: true }));
await page.getByLabel("Destination", { exact: true }).selectOption("GB");
await wait(500);
await click(page.getByText("Sea", { exact: true }).filter({ visible: true }).first());
await type(page.getByLabel("FOB value", { exact: true }), "1200000", 90);
await type(page.getByLabel("Quantity", { exact: true }), "5000", 90);
await wait(500);
beat("click Find my tariff code");
await click(page.getByRole("button", { name: "Find my tariff code" }));
await page.getByTestId("translated").waitFor({ timeout: 25000 });
beat("Understood as ... (translation)");
await wait(2500);
await page.getByTestId("hs-code").first().waitFor();
beat("HS code 6109.10.00 with reasons");
await wait(5500);

beat("click Build my readiness pack");
await click(page.getByRole("button", { name: "Build my readiness pack" }));
await page.waitForURL(/\/ship\//);
await page.getByTestId("money-total").waitFor({ timeout: 25000 });
beat("pack streams in");
await wait(3500);
beat("scroll: documents");
await scrollTo(500, 1600); await wait(2500);
beat("scroll: flags and incentives (RoDTEP vs RoSCTL)");
await scrollTo(1100, 1800); await wait(3500);
beat("UK duty 12% to 0% and trade-deal score");
const fta = page.getByTestId("fta-row");
if (await fta.count()) { await fta.scrollIntoViewIfNeeded(); await wait(3500); }
beat("click a source chip");
const row = page.locator('[data-doc="GST_LUT"]');
await scrollTo(400, 1200);
await row.scrollIntoViewIfNeeded();
await click(row.getByRole("button", { name: /Source:/ }));
await wait(3500);
await page.keyboard.press("Escape");
await wait(500);

beat("Hindi summary + read aloud");
await scrollTo(0, 1400);
await wait(800);
await click(page.getByRole("button", { name: "हिन्दी" }));
await wait(3500);
const ra = page.getByRole("button", { name: /Read aloud/ });
await click(ra);
await wait(5500);
await page.evaluate(() => window.speechSynthesis && speechSynthesis.cancel());
await click(page.getByRole("button", { name: "English" }));
await wait(800);
beat("rule changes section");
const alerts = page.locator("[data-alert]").first();
await alerts.scrollIntoViewIfNeeded();
await wait(4000);

beat("Priya pack (Germany, carbon tax)");
await page.goto(BASE + "/ship/demo-priya", { waitUntil: "networkidle" });
await page.locator('[data-alert="cbam-live"]').waitFor({ timeout: 25000 });
await page.locator('[data-flag="CBAM"]').first().scrollIntoViewIfNeeded().catch(() => {});
await wait(5000);

beat("documents: upload faulty invoice + packing list");
await page.goto(BASE + "/documents?ship=demo-ramesh", { waitUntil: "networkidle" });
await wait(1500);
await page.getByTestId("file-invoice").setInputFiles("public/demo/invoice-faulty.pdf");
await wait(900);
await page.getByTestId("file-packing").setInputFiles("public/demo/packing-faulty.pdf");
await wait(1200);
const check = page.getByRole("button", { name: /Check|Compare/ }).first();
if (await check.isVisible().catch(() => false)) await click(check);
const findings = page.getByTestId("findings");
await findings.waitFor({ timeout: 30000 });
beat("3 mistakes found: HS code, quantity, weights");
await findings.scrollIntoViewIfNeeded();
await wait(7000);

beat("ask: cited answer");
await page.goto(BASE + "/ask?ship=demo-ramesh", { waitUntil: "networkidle" });
await wait(1500);
await click(page.locator("[data-suggest]").nth(1));
await page.locator("[data-answer]").waitFor({ timeout: 30000 });
await wait(6500);
beat("ask: GDP of Brazil -> not found");
await page.getByLabel("Answer for").selectOption("none");
await type(page.getByLabel("Your question"), "What is the GDP of Brazil?", 70);
await wait(500);
await click(page.getByRole("button", { name: "Send question" }));
await page.locator("[data-answer]").nth(1).waitFor({ timeout: 30000 });
await wait(7000);

beat("sources page");
await page.goto(BASE + "/sources", { waitUntil: "networkidle" });
await wait(5000);
beat("end");

await ctx.close();
await browser.close();
const f = readdirSync(OUT).find((x) => x.endsWith(".webm"));
renameSync(`${OUT}/${f}`, `${OUT}/demo-full.webm`);
writeFileSync(`${OUT}/beats.json`, JSON.stringify(beats, null, 2));
console.log("saved", `${OUT}/demo-full.webm`);
