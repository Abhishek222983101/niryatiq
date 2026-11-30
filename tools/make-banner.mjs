// Renders tools/banner.html (real fonts) to docs/assets/banner.gif: node tools/make-banner.mjs
import { chromium } from '@playwright/test'
import { execSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
const dir = '/tmp/banner-vid'; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 560 }, recordVideo: { dir, size: { width: 1600, height: 560 } } })
const p = await ctx.newPage(); await p.goto('file://' + process.cwd() + '/tools/banner.html'); await p.waitForTimeout(5600); await ctx.close(); await b.close()
const f = readdirSync(dir).find((x) => x.endsWith('.webm'))
execSync(`ffmpeg -y -loglevel error -ss 0.4 -i ${dir}/${f} -vf "fps=14,scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" -loop 0 docs/assets/banner.gif`)
console.log('ok')
