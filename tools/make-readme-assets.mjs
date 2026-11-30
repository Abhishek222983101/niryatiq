// Records the README GIFs and screenshots from the running app (production build on :3000, fixture mode).
// Usage: node tools/make-readme-assets.mjs   (needs ffmpeg)
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readdirSync, rmSync, renameSync } from 'node:fs'

const base = process.env.BASE_URL ?? 'http://localhost:3000'
const RAW = 'docs/assets/.raw', OUT = 'docs/assets'
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

const cursor = () => {
  const d = document.createElement('div')
  d.style.cssText = 'position:fixed;z-index:99999;width:18px;height:18px;border-radius:50%;background:rgba(29,60,255,.85);border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);pointer-events:none;left:-50px;top:-50px;transform:translate(-50%,-50%);transition:transform .12s'
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(d))
  addEventListener('mousemove', (e) => { d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px' })
  addEventListener('mousedown', () => (d.style.transform = 'translate(-50%,-50%) scale(.7)'))
  addEventListener('mouseup', () => (d.style.transform = 'translate(-50%,-50%) scale(1)'))
}

async function record(name, fn, { w = 1280, h = 720, fps = 10, width = 860 } = {}) {
  rmSync(RAW, { recursive: true, force: true })
  const ctx = await b.newContext({ viewport: { width: w, height: h }, recordVideo: { dir: RAW, size: { width: w, height: h } }, colorScheme: 'light' })
  await ctx.addInitScript(cursor)
  const p = await ctx.newPage()
  const move = async (loc) => { const box = await loc.boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 22 }); await p.waitForTimeout(250) }
  const click = async (loc) => { await move(loc); await loc.click() }
  await fn(p, { move, click })
  await p.waitForTimeout(900)
  await ctx.close()
  const webm = readdirSync(RAW).find((f) => f.endsWith('.webm'))
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${RAW}/${webm}`, '-vf', `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4`, `${OUT}/${name}.gif`])
  console.log('gif', name)
}

await record('demo-classify', async (p, { click }) => {
  await p.goto(base + '/start', { waitUntil: 'networkidle' }); await p.waitForTimeout(700)
  await click(p.getByRole('button', { name: 'Fill the form' }).first()); await p.waitForTimeout(600)
  await click(p.getByRole('button', { name: 'Find my tariff code' })); await p.getByTestId('hs-code').first().waitFor()
  await p.waitForTimeout(700); await p.mouse.wheel(0, 380); await p.waitForTimeout(1600)
  await click(p.getByRole('button', { name: 'Build my readiness pack' })); await p.waitForTimeout(4200)
})
await record('demo-pack', async (p, { click }) => {
  await p.goto(base + '/ship/demo-priya', { waitUntil: 'networkidle' }); await p.waitForTimeout(4500)
  await p.mouse.wheel(0, 520); await p.waitForTimeout(900)
  await click(p.getByRole('checkbox', { name: /Commercial invoice/ })); await p.waitForTimeout(500)
  await click(p.getByRole('checkbox', { name: /Packing list/ })); await p.waitForTimeout(900)
  await p.mouse.wheel(0, 900); await p.waitForTimeout(1500)
})
await record('demo-documents', async (p, { click }) => {
  await p.goto(base + '/documents?ship=demo-ramesh', { waitUntil: 'networkidle' }); await p.waitForTimeout(900)
  await click(p.getByTestId('demo-faulty')); await p.getByTestId('findings').waitFor(); await p.waitForTimeout(1400)
  await p.mouse.wheel(0, 460); await p.waitForTimeout(1400); await p.mouse.wheel(0, 360); await p.waitForTimeout(1200)
})
await record('demo-ask', async (p, { click }) => {
  await p.goto(base + '/ask?ship=demo-ramesh', { waitUntil: 'networkidle' }); await p.waitForTimeout(800)
  await click(p.locator('[data-suggest]').nth(1)); await p.locator('[data-answer]').first().waitFor(); await p.waitForTimeout(3200)
})
await record('demo-scroll', async (p) => {
  await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200)
  const top = await p.evaluate(() => document.querySelector('#how').getBoundingClientRect().top + window.scrollY)
  await p.evaluate((v) => window.scrollTo({ top: v - 80 }), top); await p.waitForTimeout(900)
  for (let i = 0; i < 28; i++) { await p.mouse.wheel(0, 150); await p.waitForTimeout(210) }
  await p.waitForTimeout(700)
}, { fps: 9 })

// screenshots
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, colorScheme: 'light' })
const s = await ctx.newPage()
const shot = async (name, path, prep) => { await s.goto(base + path, { waitUntil: 'networkidle' }); if (prep) await prep(s); await s.waitForTimeout(900); await s.screenshot({ path: `${OUT}/shots/${name}.png` }) }
await shot('01-landing', '/', async (p) => { await p.waitForTimeout(1500) })
await shot('02-start', '/start')
await shot('03-pack-ramesh', '/ship/demo-ramesh', async (p) => { await p.waitForTimeout(4500) })
await shot('04-pack-priya', '/ship/demo-priya', async (p) => { await p.waitForTimeout(4500) })
await shot('05-documents', '/documents?ship=demo-ramesh', async (p) => { await p.getByTestId('demo-faulty').click(); await p.getByTestId('findings').waitFor(); await p.mouse.wheel(0, 300) })
await shot('06-ask', '/ask?ship=demo-ramesh', async (p) => { await p.locator('[data-suggest]').nth(2).click(); await p.locator('[data-answer]').first().waitFor(); await p.waitForTimeout(2600) })
await shot('07-trust', '/trust', async (p) => { await p.waitForTimeout(1200) })
await shot('08-pricing', '/pricing')
await b.close()
rmSync(RAW, { recursive: true, force: true })
console.log('done')
