// Measures compressed JavaScript downloaded on first load of each route (no scrolling), against budgets.
// Usage: node tools/size-check.mjs  (needs the production server on :3000)
import { chromium } from '@playwright/test'
const base = process.env.BASE_URL ?? 'http://localhost:3000'
const BUDGET = { '/': 350, '/start': 355, '/documents': 355, '/ask': 360, '/ship/demo-ramesh': 395, '/product': 350, '/trust': 350, '/pricing': 350 } // measured baseline: React + Next ≈ 240 KB gz, motion ≈ 50 KB
const b = await chromium.launch()
let fail = 0
for (const [route, kb] of Object.entries(BUDGET)) {
  const ctx = await b.newContext(); const p = await ctx.newPage()
  let bytes = 0; const pending = []
  p.on('response', (r) => { if (r.request().resourceType() === 'script') pending.push(r.request().sizes().then((s) => { bytes += s.responseBodySize }).catch(() => {})) })
  await p.goto(base + route, { waitUntil: 'networkidle' }); await Promise.all(pending)
  const k = Math.round(bytes / 1024); const ok = k <= kb; if (!ok) fail++
  console.log(`${ok ? 'ok  ' : 'OVER'} ${route.padEnd(20)} ${String(k).padStart(4)} KB JS (budget ${kb})`)
  await ctx.close()
}
await b.close(); process.exit(fail ? 1 : 0)
