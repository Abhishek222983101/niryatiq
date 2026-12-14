// Builds src/panel/niryatiq-panel.ts into public/panel.js (one file, minified, no framework). Fails if it is over 30 KB gzipped (API §4).
import { build } from 'esbuild'
import { readFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const out = 'public/panel.js'
await build({ entryPoints: ['src/panel/niryatiq-panel.ts'], outfile: out, bundle: true, minify: true, format: 'iife', target: ['es2020'], legalComments: 'none', logLevel: 'error' })
const raw = statSync(out).size, gz = gzipSync(readFileSync(out)).length
console.log(`build:panel ok  ${out}  ${(raw / 1024).toFixed(1)} KB raw, ${(gz / 1024).toFixed(1)} KB gzip (limit 30 KB)`)
if (gz > 30 * 1024) { console.error('build:panel FAILED: over 30 KB gzip'); process.exit(1) }
