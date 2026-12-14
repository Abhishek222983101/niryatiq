import { chromium } from '@playwright/test'
const b = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" })); const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 })
await p.goto('file://' + process.cwd() + '/docs/diagrams/index.html'); await p.waitForTimeout(6000)
const el = await p.$('#\\30 0-master + small + .d'); const n = await p.$$eval('svg', (s) => s.length)
if (el) await el.screenshot({ path: 'docs/diagrams/00-master.png' }); await p.screenshot({ path: 'docs/diagrams/index-top.png' })
console.log('svgs rendered:', n, el ? 'master png ok' : 'master not found'); await b.close()
