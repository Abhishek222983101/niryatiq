// Usage: node tools/shoot-scroll.mjs <outPrefix> <light|dark> <width>  — #how at four scroll positions
import { chromium } from '@playwright/test'
const [, , out, scheme = 'light', w = '1440'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: +w, height: +w < 600 ? 844 : 900 }, colorScheme: scheme })
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle' })
const top = await p.evaluate(() => document.querySelector('#how').getBoundingClientRect().top + window.scrollY)
const span = await p.evaluate(() => document.querySelector('#how').offsetHeight)
for (const [i, f] of [0.05, 0.3, 0.55, 0.85].entries()) {
  await p.evaluate((v) => window.scrollTo(0, v), top + span * f); await p.waitForTimeout(1600)
  await p.screenshot({ path: `${out}-${i}.png` })
}
await b.close()
