// Usage: node tools/shoot-bottom.mjs <out.png> [width] [height]
import { chromium } from '@playwright/test'
const [, , out, w = '1920', h = '1080'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle' })
await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(2500)
await p.screenshot({ path: out })
await b.close()
