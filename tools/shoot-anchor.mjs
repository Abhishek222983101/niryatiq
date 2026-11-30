// Usage: node tools/shoot-anchor.mjs <out.png> <#anchor> <light|dark> <width> [extraScrollPx]
import { chromium } from '@playwright/test'
const [, , out, anchor, scheme = 'light', w = '1440', extra = '0'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: +w, height: +w < 600 ? 844 : 900 }, colorScheme: scheme })
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle' })
await p.evaluate(([a, e]) => { const el = document.querySelector(a); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + Number(e)) }, [anchor, extra])
await p.waitForTimeout(2200)
await p.screenshot({ path: out })
await b.close()
