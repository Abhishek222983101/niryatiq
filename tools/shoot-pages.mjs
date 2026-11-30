// Usage: node tools/shoot-pages.mjs <outDir> <light|dark> <width> <path,path,...>  — full-page shots of site pages
import { chromium } from '@playwright/test'
const [, , out, scheme = 'light', w = '1440', paths = '/product,/trust,/pricing'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: +w, height: +w < 600 ? 844 : 900 }, colorScheme: scheme })
for (const r of paths.split(',')) {
  await p.goto('http://localhost:3000' + r, { waitUntil: 'networkidle' })
  const H = await p.evaluate(() => document.body.scrollHeight)
  for (let y = 0; y < H; y += 700) { await p.evaluate((v) => window.scrollTo(0, v), y); await p.waitForTimeout(250) }
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(600)
  await p.screenshot({ path: `${out}/${r.slice(1).replace(/\//g, '_')}-${scheme}-${w}.png`, fullPage: true })
}
await b.close()
