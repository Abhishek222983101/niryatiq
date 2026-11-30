// Usage: node tools/shoot-hero.mjs <outDir>  — viewport shots with software WebGL (globe renders)
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'docs/screens/tmp'
const base = process.env.BASE_URL ?? 'http://localhost:3000'
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
for (const vp of [{ n: 'desktop', width: 1440, height: 900 }, { n: 'mobile', width: 390, height: 844 }]) {
  const p = await b.newPage({ viewport: vp })
  await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(3000)
  await p.screenshot({ path: `${out}/hero-${vp.n}.png` })
  await p.evaluate(() => window.scrollTo(0, 1000)); await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}/why-${vp.n}.png` })
  await p.close()
}
await b.close()
