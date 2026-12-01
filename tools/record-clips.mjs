// Records crisp per-beat clips of the live app for the pitch video (CDP screencast at 2x, cursor overlay).
// Usage: node tools/record-clips.mjs [onlyClip...]   → ~/niryatiq-video/public/rec/<clip>.mp4
import { chromium } from "@playwright/test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const BASE = process.env.BASE ?? "https://niryatiq-six.vercel.app";
const OUTDIR = process.env.HOME + "/niryatiq-video/public/rec";
const TMP = "/tmp/clips";
mkdirSync(OUTDIR, { recursive: true });
const only = new Set(process.argv.slice(2));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, colorScheme: "light" });
await ctx.addInitScript(() => {
  const mk = () => {
    if (document.getElementById("__cur")) return;
    const c = document.createElement("div");
    c.id = "__cur";
    c.innerHTML = `<svg width="26" height="26" viewBox="0 0 26 26"><path d="M5 3 L5 21 L9.6 16.8 L12.6 23.4 L15.6 22 L12.7 15.6 L19 15.4 Z" fill="#0a0a0a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    c.style.cssText = "position:fixed;z-index:2147483647;left:0;top:0;pointer-events:none;transform:translate(var(--x,-60px),var(--y,-60px));filter:drop-shadow(0 2px 3px rgba(0,0,0,.25))";
    const r = document.createElement("div");
    r.id = "__ring";
    r.style.cssText = "position:fixed;z-index:2147483646;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid rgba(29,60,255,.55);pointer-events:none;opacity:0;transform:translate(var(--x),var(--y)) scale(.4)";
    document.documentElement.append(r, c);
    const xy = sessionStorage.getItem("__xy");
    if (xy) { const [x, y] = xy.split(","); for (const el of [c, r]) { el.style.setProperty("--x", x + "px"); el.style.setProperty("--y", y + "px"); } }
    addEventListener("mousemove", (e) => { for (const el of [c, r]) { el.style.setProperty("--x", e.clientX + "px"); el.style.setProperty("--y", e.clientY + "px"); } sessionStorage.setItem("__xy", e.clientX + "," + e.clientY); }, true);
    addEventListener("mousedown", () => { r.animate([{ opacity: 0.9, transform: getComputedStyle(r).transform + " scale(.4)" }, { opacity: 0, transform: getComputedStyle(r).transform + " scale(1.6)" }], { duration: 520, easing: "cubic-bezier(.2,.7,.2,1)" }); }, true);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", mk); else mk();
});
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
const wait = (ms) => page.waitForTimeout(ms);
let mx = 1100, my = 700;

async function glide(loc, ms = 650) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const tx = b.x + b.width / 2, ty = b.y + b.height / 2;
  const n = Math.max(12, Math.round(ms / 16));
  for (let i = 1; i <= n; i++) {
    const k = i / n, e = 1 - Math.pow(1 - k, 3);
    await page.mouse.move(mx + (tx - mx) * e, my + (ty - my) * e);
    await wait(10);
  }
  mx = tx; my = ty;
}
const click = async (loc, ms) => { await glide(loc, ms); await wait(180); await page.mouse.down(); await wait(70); await page.mouse.up(); };
async function smooth(y, ms = 1200) {
  await page.evaluate(([to, dur]) => new Promise((res) => {
    const from = scrollY, t0 = performance.now();
    const f = (t) => { const k = Math.min(1, (t - t0) / dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; scrollTo(0, from + (to - from) * e); k < 1 ? requestAnimationFrame(f) : res(); };
    requestAnimationFrame(f);
  }), [y, ms]);
}
const scrollToEl = async (loc, offset = 120, ms = 1200) => {
  const y = await loc.evaluate((el, off) => el.getBoundingClientRect().top + scrollY - off, offset);
  await smooth(Math.max(0, y), ms);
};

async function clip(name, fn) {
  if (only.size && !only.has(name)) return;
  const dir = `${TMP}/${name}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const frames = [];
  const onFrame = async (f) => {
    frames.push({ t: f.metadata.timestamp, file: `${dir}/${String(frames.length).padStart(5, "0")}.jpg` });
    writeFileSync(frames.at(-1).file, Buffer.from(f.data, "base64"));
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  };
  cdp.on("Page.screencastFrame", onFrame);
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 2880, maxHeight: 1620, everyNthFrame: 1 });
  const t0 = Date.now() / 1000;
  await fn();
  const t1 = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  cdp.off("Page.screencastFrame", onFrame);
  // concat list with real durations; last frame held to the end of the segment
  let list = "";
  if (frames[0].t < t0) frames[0].t = t0;
  frames.forEach((f, i) => { const next = frames[i + 1]?.t ?? t1; list += `file '${f.file}'\nduration ${Math.max(0.001, next - f.t).toFixed(4)}\n`; });
  list += `file '${frames.at(-1).file}'\n`;
  writeFileSync(`${dir}/list.txt`, list);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-vf", "fps=30,scale=2880:1620:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-movflags", "+faststart", `${OUTDIR}/${name}.mp4`]);
  console.log(name.padEnd(10), `${(t1 - t0).toFixed(1)}s`, `${frames.length} frames`, `lead ${(frames[0].t - t0).toFixed(2)}s`);
}

// ---------- landing
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.mouse.move(mx, my);
await wait(1500);
await clip("landing", async () => {
  await wait(2600);
  await smooth(820, 2600); await wait(1600);
  await smooth(1750, 2600); await wait(2200);
  await smooth(2700, 2600); await wait(1500);
});

// ---------- start: type in Hindi
await page.goto(BASE + "/start", { waitUntil: "networkidle" });
await wait(1000);
const product = page.getByRole("textbox", { name: "Product", exact: true });
await clip("d-start", async () => {
  await wait(500);
  await click(product, 700);
  await product.pressSequentially("सूती टी-शर्ट, निटेड", { delay: 85 });
  await wait(250);
  const dest = page.getByLabel("Destination", { exact: true });
  await glide(dest, 500); await dest.selectOption("GB"); await wait(250);
  await click(page.getByText("Sea", { exact: true }).filter({ visible: true }).first(), 450);
  const fob = page.getByLabel("FOB value", { exact: true });
  await click(fob, 450); await fob.pressSequentially("1200000", { delay: 55 });
  const qty = page.getByLabel("Quantity", { exact: true });
  await click(qty, 400); await qty.pressSequentially("5000", { delay: 60 });
  await wait(500);
});
await clip("d-hs", async () => {
  await click(page.getByRole("button", { name: "Find my tariff code" }), 600);
  await page.getByTestId("hs-code").first().waitFor({ timeout: 30000 });
  await wait(700);
  await scrollToEl(page.getByTestId("hs-card"), 140, 1200);
  await glide(page.getByTestId("hs-code").first(), 900);
  await wait(3200);
});

// ---------- pack
await clip("d-pack", async () => {
  await click(page.getByRole("button", { name: "Build my readiness pack" }), 600);
  await page.waitForURL(/\/ship\//);
  await page.getByTestId("money-total").waitFor({ timeout: 30000 });
  await wait(2600);
  await smooth(560, 2000); await wait(1800);
});
await clip("d-money", async () => {
  const rod = page.locator('[data-scheme="RoDTEP"]');
  await scrollToEl(rod, 260, 1600); await wait(400);
  await glide(rod, 800); await wait(2600);
  const fta = page.getByTestId("fta-row");
  await scrollToEl(fta, 300, 1400); await glide(fta, 700); await wait(2600);
});
await clip("d-source", async () => {
  const row = page.locator('[data-doc="GST_LUT"]');
  await scrollToEl(row, 300, 1300); await wait(300);
  await click(row.getByRole("button", { name: /Source:/ }), 700);
  await wait(3000);
});
await page.keyboard.press("Escape");
await smooth(0, 10); await wait(600);
await clip("d-hindi", async () => {
  const hi = page.getByRole("button", { name: "हिन्दी" });
  await scrollToEl(page.getByTestId("summary"), 260, 900);
  await click(hi, 600); await wait(900);
  await click(page.getByRole("button", { name: /Read aloud/ }), 600);
  await wait(2200);
  await page.evaluate(() => speechSynthesis.cancel());
});

// ---------- priya
await page.goto(BASE + "/ship/demo-priya", { waitUntil: "networkidle" });
await page.locator('[data-alert="cbam-live"]').waitFor({ timeout: 30000 });
await wait(800);
await clip("d-priya", async () => {
  await wait(1600);
  const flag = page.locator('[data-flag="CBAM"]').first();
  await scrollToEl(flag, 260, 1500); await glide(flag, 700); await wait(2000);
  const alerts = page.locator('[data-alert="cbam-live"]');
  await scrollToEl(alerts, 220, 1500); await glide(alerts, 700); await wait(2200);
});

// ---------- documents
await page.goto(BASE + "/documents?ship=demo-ramesh", { waitUntil: "networkidle" });
await wait(800);
await clip("d-docs", async () => {
  await wait(600);
  await click(page.getByTestId("demo-faulty"), 800);
  const findings = page.getByTestId("findings");
  await findings.waitFor({ timeout: 30000 });
  await wait(600);
  await scrollToEl(findings, 120, 1500);
  await glide(findings.locator("[data-finding]").first(), 700); await wait(900);
  await glide(findings.locator("[data-finding]").nth(2), 700); await wait(2200);
});

// ---------- ask
await page.goto(BASE + "/ask", { waitUntil: "networkidle" });
await page.getByLabel("Answer for").selectOption("none");
await wait(800);
await clip("d-ask", async () => {
  const q = page.getByLabel("Your question");
  await click(q, 600);
  await q.pressSequentially("What is the GDP of Brazil?", { delay: 45 });
  await click(page.getByRole("button", { name: "Send question" }), 400);
  await page.locator("[data-answer]").first().waitFor({ timeout: 30000 });
  await wait(3800);
});

await browser.close();
