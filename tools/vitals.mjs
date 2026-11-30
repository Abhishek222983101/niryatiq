// Largest Contentful Paint and layout shift on a throttled phone profile (4x CPU slowdown, ~1.6 Mbps). Usage: node tools/vitals.mjs
import { chromium, devices } from '@playwright/test'
const base = process.env.BASE_URL ?? 'http://localhost:3000'
const b = await chromium.launch()
for (const route of ['/', '/start', '/ship/demo-ramesh', '/documents', '/ask']) {
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage()
  const c = await ctx.newCDPSession(p)
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
  await p.addInitScript(() => { window.__v = { lcp: 0, cls: 0 }; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value }).observe({ type: 'layout-shift', buffered: true }) })
  await p.goto(base + route, { waitUntil: 'load' }); await p.waitForTimeout(3500)
  const v = await p.evaluate(() => window.__v)
  console.log(`${route.padEnd(20)} LCP ${(v.lcp / 1000).toFixed(2)} s   CLS ${v.cls.toFixed(3)}`)
  await ctx.close()
}
await b.close()
