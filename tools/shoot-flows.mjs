// Usage: node tools/shoot-flows.mjs <outDir>  — captures the document check and ask-the-rules flows after interaction
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'docs/screens/tmp'
const base = process.env.BASE_URL ?? 'http://localhost:3000'
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' })
const p = await ctx.newPage()
await p.goto(base + '/documents?ship=demo-ramesh', { waitUntil: 'networkidle' })
await p.screenshot({ path: `${out}/docs-empty.png` })
await p.getByTestId('demo-faulty').click(); await p.getByTestId('findings').waitFor({ timeout: 20000 }); await p.waitForTimeout(700)
await p.screenshot({ path: `${out}/docs-found.png`, fullPage: true })
await p.goto(base + '/ask?ship=demo-ramesh', { waitUntil: 'networkidle' })
await p.screenshot({ path: `${out}/ask-empty.png` })
await p.locator('[data-suggest]').nth(1).click(); await p.locator('[data-answer]').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(2200)
await p.screenshot({ path: `${out}/ask-answer.png`, fullPage: true })
await b.close(); console.log('ok')
