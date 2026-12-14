// D-F33: the host shell and the panel talk to the public API only (FR-41, D-F03).
// Fails if src/app/(app)/**, src/components/app/** or src/panel/** import server-only layers.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ROOTS = ['src/app/(app)', 'src/components/app', 'src/panel', 'src/app/embed']
const FORBIDDEN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"](?:@\/lib\/(?:db|agents|channels|pipeline|llm)(?:\/[^'"]*)?|(?:\.\.?\/)+(?:lib\/)?(?:db|agents|channels|pipeline|llm)(?:\/[^'"]*)?)['"]/g
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mjs|jsx?)$/.test(p) ? [p] : [] })

const bad = []
let scanned = 0
for (const root of ROOTS.filter(existsSync)) {
  for (const file of walk(root)) {
    scanned++
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => { if (new RegExp(FORBIDDEN.source).test(line)) bad.push(`${file}:${i + 1}  ${line.trim().slice(0, 100)}`) })
  }
}
if (bad.length) { console.error(`check:boundaries FAILED (${bad.length})\n` + bad.join('\n')); process.exit(1) }
console.log(`check:boundaries ok (${scanned} files in ${ROOTS.filter(existsSync).length || 0} roots; roots that do not exist yet are skipped)`)
