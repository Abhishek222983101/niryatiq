// Usage: node tools/shoot-url.mjs <url> <out.png> [scrollY] [width] [height]
import { chromium } from '@playwright/test'
const [, , url, out, y = '0', w = '1920', h = '1080'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500)
if (+y) { await p.evaluate((v) => window.scrollTo(0, v), +y); await p.waitForTimeout(2000) }
await p.screenshot({ path: out })
await b.close()
