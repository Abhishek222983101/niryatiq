// Usage: node tools/shoot-sections.mjs <outDir> [light|dark] [width]  — scrolls the landing page and shoots each viewport
import { chromium } from '@playwright/test'
const [, , out = 'docs/screens/tmp', scheme = 'light', w = '1440'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: +w, height: 900 }, colorScheme: scheme })
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500)
const H = await p.evaluate(() => document.body.scrollHeight)
let i = 0
for (let y = 0; y < H; y += 880) { await p.evaluate((v) => window.scrollTo(0, v), y); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/${scheme}-${String(i++).padStart(2, '0')}.png` }) }
await b.close(); console.log(i, 'shots')
