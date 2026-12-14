// Records the finale demo clips from a LOCAL server on the e2e database (calls are dry-run there; live data is never touched).
// Usage: BASE=http://localhost:3100 node tools/record-finale.mjs [clip...]   → ~/niryatiq-finale-video/public/rec/<clip>.mp4
import { chromium } from "@playwright/test";
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3100";
if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(BASE)) throw new Error("record only against a local server");
const OUTDIR = process.env.HOME + "/niryatiq-finale-video/public/rec";
const TMP = "/tmp/claude-1000/s/170350277957/scratchpad/clips";
const FIX = path.resolve("data/fixtures/shipments/SHP-118");
const PASS = (() => { const m = readFileSync(".env", "utf8").match(/^DEMO_LIVE_PASSCODE=(.*)$/m); return m ? m[1].trim().replace(/^["']|["']$/g, "") : "demo"; })();
mkdirSync(OUTDIR, { recursive: true });
const only = new Set(process.argv.slice(2));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function reset(state) {
  const r = await fetch(new URL("/api/v1/demo/reset", BASE), { method: "POST", headers: { "content-type": "application/json", "X-Demo-Passcode": PASS, Origin: BASE, "Sec-Fetch-Site": "same-origin" }, body: JSON.stringify({ state }) });
  if (!r.ok) throw new Error(`reset ${state}: ${r.status}`);
}

const browser = await chromium.launch({ executablePath: process.env.HOME + "/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, colorScheme: "light" });
await ctx.addInitScript(() => {
  const mk = () => {
    if (document.getElementById("__cur")) return;
    const st = document.createElement("style");
    // the floating page guide and the tour bar are help for first-time users; they only clutter a recording
    st.textContent = `[data-testid="page-guide"],[data-testid="tour-bar"],[data-tour-bar],nextjs-portal{display:none!important}`;
    document.documentElement.append(st);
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
const T = (id) => page.getByTestId(id);
let mx = 1100, my = 700;

async function glide(loc, ms = 650) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  const tx = b.x + b.width / 2, ty = b.y + b.height / 2;
  const n = Math.max(12, Math.round(ms / 16));
  for (let i = 1; i <= n; i++) { const k = i / n, e = 1 - Math.pow(1 - k, 3); await page.mouse.move(mx + (tx - mx) * e, my + (ty - my) * e); await wait(10); }
  mx = tx; my = ty;
}
const click = async (loc, ms) => { await glide(loc, ms); await wait(200); await page.mouse.down(); await wait(80); await page.mouse.up(); };
async function smooth(y, ms = 1200) {
  await page.evaluate(([to, dur]) => new Promise((res) => {
    const from = scrollY, t0 = performance.now();
    const f = (t) => { const k = Math.min(1, (t - t0) / dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; scrollTo(0, from + (to - from) * e); k < 1 ? requestAnimationFrame(f) : res(); };
    requestAnimationFrame(f);
  }), [y, ms]);
}
const blockers = async () => Number((await T("readiness-blockers").textContent().catch(() => "0")) ?? "0");

async function clip(name, fn) {
  if (only.size && !only.has(name)) return false;
  const dir = `${TMP}/${name}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const frames = [];
  const onFrame = async (f) => {
    frames.push({ t: f.metadata.timestamp, file: `${dir}/${String(frames.length).padStart(5, "0")}.jpg` });
    writeFileSync(frames.at(-1).file, Buffer.from(f.data, "base64"));
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  };
  cdp.on("Page.screencastFrame", onFrame);
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 2880, maxHeight: 1620, everyNthFrame: 1 });
  const t0 = Date.now() / 1000;
  const marks = [];
  await fn((label) => marks.push({ label, t: +(Date.now() / 1000 - t0).toFixed(2) }));
  const t1 = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  cdp.off("Page.screencastFrame", onFrame);
  let list = "";
  if (frames[0].t < t0) frames[0].t = t0;
  frames.forEach((f, i) => { const next = frames[i + 1]?.t ?? t1; list += `file '${f.file}'\nduration ${Math.max(0.001, next - f.t).toFixed(4)}\n`; });
  list += `file '${frames.at(-1).file}'\n`;
  writeFileSync(`${dir}/list.txt`, list);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-vf", "fps=30,scale=2880:1620:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-movflags", "+faststart", `${OUTDIR}/${name}.mp4`]);
  rmSync(dir, { recursive: true, force: true });
  writeFileSync(`${OUTDIR}/${name}.marks.json`, JSON.stringify({ dur: +(t1 - t0).toFixed(2), marks }, null, 1));
  log(name.padEnd(12), `${(t1 - t0).toFixed(1)}s`, `${frames.length} frames`, marks.map((m) => `${m.label}@${m.t}`).join(" "));
  return true;
}

// ---------------------------------------------------------------- landing
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.mouse.move(mx, my); await wait(1500);
await clip("landing", async (mark) => {
  await wait(2500); mark("top");
  await smooth(800, 2600); await wait(2200); mark("s1");
  await smooth(1700, 2600); await wait(2200); mark("s2");
  await smooth(2600, 2600); await wait(1800);
});

// ---------------------------------------------------------------- the hero journey (one continuous story, split into clips)
const hero = ["d-drop", "d-desk", "d-matrix", "d-source", "d-findings", "d-accept", "d-pack", "d-handoff", "d-cha", "d-call"];
if (!only.size || hero.some((h) => only.has(h))) {
  if (!process.env.NORESET) await reset("empty");
  await page.goto(BASE + (process.env.NORESET ? "/app/s/SHP-118/pack" : "/app/s/SHP-118"), { waitUntil: "networkidle" });
  if (!process.env.NORESET) await T("drop-zone").waitFor();
  await wait(1500);

  await clip("d-drop", async (mark) => {
    await wait(800);
    await glide(T("drop-zone"), 900); await wait(500); mark("drop");
    await T("drop-input").setInputFiles(["01-po.eml", "02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "05-gstinv.pdf", "06-lc.pdf", "07-bkg.pdf", "08-supinv.jpg"].map((f) => path.join(FIX, f)));
    await page.waitForFunction(() => document.querySelector('[data-testid="readiness-card"]')?.getAttribute("data-verdict") === "checking", null, { timeout: 15000 });
    mark("checking"); await wait(4000);
  });
  await clip("d-desk", async (mark) => {
    await glide(T("live-desk"), 900);
    await page.waitForFunction(() => document.querySelector('[data-testid="readiness-card"]')?.getAttribute("data-verdict") === "no_go", null, { timeout: 150000 });
    mark("nogo"); await wait(500);
    await glide(T("readiness-card"), 900); await wait(4500); mark("held");
  });
  await clip("d-matrix", async (mark) => {
    await click(T("tab-matrix"), 700); await wait(1800); mark("matrix");
    await glide(T("cell-totals.qty-PL"), 900); await wait(1600); mark("qty");
    await glide(T("cell-totals.gross_kg-CI"), 900); await wait(1800); mark("kg");
  });
  await clip("d-source", async (mark) => {
    await click(T("cell-totals.gross_kg-CI"), 600);
    await T("evidence-drawer").waitFor({ timeout: 10000 }); mark("open");
    await wait(6000);
    await click(T("evidence-close"), 700); await wait(800);
  });
  await clip("d-findings", async (mark) => {
    await click(T("tab-findings"), 700); await T("findings").waitFor(); await wait(1500); mark("list");
    for (const r of ["QTY-001", "WGT-002", "HSC-001", "PRC-001", "DOC-002"]) { await glide(page.getByTestId(`finding-${r}`).first(), 800); await wait(1700); mark(r); }
  });
  await clip("d-accept", async (mark) => {
    for (const r of ["QTY-001", "WGT-002", "HSC-001", "PRC-001", "DOC-002"]) {
      await click(page.getByTestId(`finding-${r}`).first(), 600); await wait(700);
      await click(T(`finding-accept-${r}`), 600); mark(r);
      const want = (await blockers()) - 1;
      await page.waitForFunction((w) => Number(document.querySelector('[data-testid="readiness-blockers"]')?.textContent ?? "9") <= w, want, { timeout: 15000 }).catch(() => {});
      await wait(2600);
    }
    await page.waitForFunction(() => document.querySelector('[data-testid="readiness-card"]')?.getAttribute("data-verdict") === "go", null, { timeout: 30000 });
    mark("go"); await glide(T("readiness-card"), 800); await wait(3500);
  });
  await clip("d-pack", async (mark) => {
    await click(T("readiness-primary"), 700); await T("generate-pack").waitFor(); await wait(1200);
    await click(T("generate-pack"), 700); mark("generate");
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="pack-list"] [data-state="done"]').length >= 10, null, { timeout: 60000 });
    mark("done"); await wait(1200);
    await glide(T("value-check"), 900); await wait(3500); mark("zero");
  });
  await clip("d-handoff", async (mark) => {
    if (await T("build-exchange").count()) await click(T("build-exchange"), 700);
    await T("exchange-card").waitFor({ timeout: 30000 }); await glide(T("exchange-card"), 800); mark("exchange"); await wait(2000);
    await glide(T("handoff-sheet"), 800); await wait(1800);
    if (!(await T("owner-lock").getAttribute("aria-label"))?.includes("are on")) {
      await click(T("owner-lock"), 700); await T("passcode-input").pressSequentially(PASS, { delay: 70 }); await click(T("passcode-submit"), 500);
      await page.waitForFunction(() => !document.querySelector('[data-testid="passcode-dialog"]'), null, { timeout: 10000 });
    }
    await click(T("handoff-approve"), 800); mark("approve");
    await page.waitForFunction(() => /Sent to Kumar Clearing/.test(document.querySelector('[data-testid="handoff-sent"]')?.textContent ?? ""), null, { timeout: 60000 });
    mark("sent"); await wait(3500);
  });
  // the CHA's checklist comes back by itself (AUTO_CHA_REPLY=1 on the recording server); open the findings and wait for it
  await page.goto(BASE + "/app/s/SHP-118?tab=findings", { waitUntil: "networkidle" }); await wait(800);
  await clip("d-cha", async (mark) => {
    await page.waitForFunction(() => !!document.querySelector('[data-testid="finding-CHA-001"]'), null, { timeout: 150000 }).catch(() => {});
    if (!(await page.getByTestId("finding-CHA-001").count())) { await page.reload({ waitUntil: "networkidle" }); await page.getByTestId("finding-CHA-001").first().waitFor({ timeout: 60000 }); }
    mark("cha"); await wait(1200);
    await glide(page.getByTestId("finding-CHA-001").first(), 900); await wait(2200); mark("cha001");
    await glide(page.getByTestId("finding-SCH-001").first(), 900); await wait(2200); mark("sch001");
    const card = page.locator("[data-testid^='action-card-']").first();
    await card.waitFor({ timeout: 30000 }); await glide(card, 900); await wait(2500); mark("card");
  });
  await clip("d-call", async (mark) => {
    const mirror = T("phone-mirror");
    if (!(await mirror.isVisible().catch(() => false))) {
      await mirror.waitFor({ timeout: 25000 }).catch(async () => { await click(page.locator("[data-testid^='action-ring-']").first(), 700); await mirror.waitFor({ timeout: 25000 }); });
    }
    mark("ringing"); await wait(800); await glide(mirror, 900);
    await T("caption-line").first().waitFor({ timeout: 20000 }).catch(() => {});
    await wait(5000); mark("said");
    const yes = page.getByTestId("simulate-yes");
    if (await yes.count()) { await click(yes, 700); mark("haan"); }
    await page.waitForFunction(() => document.querySelector('[data-testid="phone-mirror"]')?.getAttribute("data-state") === "approved", null, { timeout: 30000 }).catch(() => {});
    mark("approved"); await wait(2500);
    const done = page.locator("[data-testid^='action-done-']").first();
    if (await done.count()) { await glide(done, 900); }
    await wait(3500);
  });
}

// ---------------------------------------------------------------- ask
await page.goto(BASE + "/app/ask", { waitUntil: "networkidle" }); await wait(1200);
await clip("d-ask", async (mark) => {
  const q = T("ask-input");
  await click(q, 700); await q.pressSequentially("which countries do we ship to", { delay: 55 }); mark("typed");
  await click(T("ask-submit"), 500);
  await T("ask-answer").waitFor({ timeout: 30000 }); mark("answer"); await wait(2500);
  await glide(T("ask-answer"), 700); await wait(1200);
  if (await T("ask-sql-toggle").count()) { await click(T("ask-sql-toggle"), 700); mark("sql"); }
  await wait(3500);
});

// ---------------------------------------------------------------- the panel inside a stand-in ERP
await page.goto(BASE + "/embed", { waitUntil: "networkidle" }); await wait(2500);
await clip("embed", async (mark) => {
  await wait(3000); mark("panel");
  await smooth(700, 2600); await wait(2600); mark("log");
  await smooth(0, 2000); await wait(1500);
});

// ---------------------------------------------------------------- proof
await page.goto(BASE + "/proof", { waitUntil: "networkidle" }); await wait(2000);
await clip("proof", async (mark) => {
  await wait(2500); mark("top");
  await smooth(900, 2800); await wait(2200); mark("s1");
  await smooth(1900, 2800); await wait(2200); mark("s2");
});

// ---------------------------------------------------------------- extra UI tour (runs after the journey, so the inbox, timeline and register have real activity)
async function tabs(prefix) { return page.locator(`[data-testid^="${prefix}"]`).filter({ visible: true }); }
await page.goto(BASE + "/app", { waitUntil: "networkidle" }); await wait(1500);
await clip("x-register", async (mark) => {
  await wait(1500); mark("list");
  const rows = await tabs("register-row-");
  const n = Math.min(3, await rows.count());
  for (let i = 0; i < n; i++) { await glide(rows.nth(i), 800); await wait(1400); }
  if (await T("needs-you").count()) { await glide(T("needs-you"), 800); mark("needs"); await wait(2000); }
  await wait(1200);
});
await page.goto(BASE + "/app/inbox", { waitUntil: "networkidle" }); await wait(1500);
await clip("x-inbox", async (mark) => {
  await wait(1500); mark("list");
  const items = await tabs("inbox-item-");
  if (await items.count()) { await click(items.first(), 800); await wait(2500); mark("detail"); }
  if ((await items.count()) > 1) { await click(items.nth(1), 800); await wait(2500); }
  await wait(1000);
});
await page.goto(BASE + "/app/s/SHP-118?tab=documents", { waitUntil: "networkidle" }); await wait(1500);
{ const m = page.getByRole("button", { name: "Minimise the call" }); if (await m.count()) { await m.first().click(); await wait(600); } }
await clip("x-docs", async (mark) => {
  await wait(1200); mark("list");
  const rows = page.locator('[data-testid^="doc-"]').filter({ visible: true });
  const n = Math.min(8, await rows.count());
  for (let i = 0; i < n; i++) { await glide(rows.nth(i), 500); await wait(650); }
  const photo = rows.filter({ hasText: /supinv|jpg|photo|Supplier/i }).first();
  if (await photo.count()) { await click(photo, 700); mark("photo"); await wait(4500); await page.keyboard.press("Escape"); }
  await wait(1200);
});
await clip("x-timeline", async (mark) => {
  await smooth(0, 600);
  await click(T("tab-timeline"), 700); await wait(1800); mark("timeline");
  await smooth(500, 2600); await wait(1500); await smooth(1100, 2600); await wait(1500);
});
await page.goto(BASE + "/app/radar", { waitUntil: "networkidle" }); await wait(1800);
await clip("x-radar", async (mark) => {
  await wait(1500); mark("radar");
  const it = await tabs("radar-item-");
  for (let i = 0; i < Math.min(3, await it.count()); i++) { await glide(it.nth(i), 700); await wait(1300); }
  await wait(1500);
});
await page.goto(BASE + "/app/masters", { waitUntil: "networkidle" }); await wait(1500);
await clip("x-masters", async (mark) => {
  await wait(1200); mark("org");
  for (const id of ["products", "lc", "licences"]) { const tb = T(`masters-tab-${id}`); if (await tb.count()) { await click(tb, 700); await wait(1900); mark(id); } }
  await wait(800);
});
await page.goto(BASE + "/app/s/SHP-119", { waitUntil: "networkidle" }); await wait(1500);
await clip("x-shp119", async (mark) => {
  const F2 = path.resolve("data/fixtures/shipments/SHP-119");
  if (await T("drop-zone").count()) {
    await glide(T("drop-zone"), 900); await wait(400); mark("drop");
    await T("drop-input").setInputFiles(["01-po.pdf", "02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "05-bkg.pdf"].map((f) => path.join(F2, f)));
  }
  await page.waitForFunction(() => ["no_go", "go"].includes(document.querySelector('[data-testid="readiness-card"]')?.getAttribute("data-verdict") ?? ""), null, { timeout: 150000 });
  mark("verdict"); await wait(1200);
  await glide(T("readiness-card"), 800); await wait(2000);
  await click(T("tab-findings"), 700); await wait(1500);
  const doc3 = page.getByTestId("finding-DOC-003").first();
  if (await doc3.count()) { await click(doc3, 700); mark("doc003"); await wait(3500); }
  await wait(1000);
});
await page.goto(BASE + "/docs/xportpro", { waitUntil: "networkidle" }); await wait(1500);
await clip("x-docspage", async (mark) => {
  await wait(1500); mark("top");
  for (const y of [700, 1500, 2400, 3300]) { await smooth(y, 2400); await wait(1500); }
});
await page.goto(BASE + "/architecture", { waitUntil: "networkidle" }); await wait(2500);
await clip("x-arch", async (mark) => {
  await wait(2000); mark("top");
  for (const y of [800, 1700, 2600]) { await smooth(y, 2600); await wait(1800); }
});

await browser.close();
log("done");
