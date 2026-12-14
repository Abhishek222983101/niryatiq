// Fails if a secret-looking string, or any value from .env, appears in a file that could be committed or served.
// Prints file:line and the rule name only. Never prints a matched value.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, extname } from 'node:path'

const SKIP_DIRS = new Set(['node_modules', '.next', 'graft', '.git', 'test-results', 'playwright-report', '.secrets', '.vercel', 'coverage', '.venv', 'raw', 'models'])
const SKIP_FILES = new Set(['.env', 'pnpm-lock.yaml'])
const TEXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.md', '.mdx', '.css', '.html', '.txt', '.yml', '.yaml', '.sh', '.py', '.toml', '.sql', '.example', '.mmd', ''])
const RULES = [
  ['groq-key', /gsk_[A-Za-z0-9]{20,}/],
  ['neon-password', /npg_[A-Za-z0-9]{8,}/],
  ['twilio-sid', /\bAC[a-f0-9]{32}\b/],
  ['twilio-api-key', /\bSK[a-f0-9]{32}\b/],
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['db-url-with-password', /postgres(?:ql)?:\/\/[^\s:@/]+:[^\s@/]{6,}@/],
  ['bearer-literal', /Bearer\s+[A-Za-z0-9._-]{32,}/],
  ['assigned-secret', /(?:api[_-]?key|secret|token|password)['"]?\s*[:=]\s*['"][A-Za-z0-9_\-/+]{28,}['"]/i],
]
const envValues = []
if (existsSync('.env')) for (const l of readFileSync('.env', 'utf8').split('\n')) {
  const m = l.match(/^[A-Z0-9_]+=(.*)$/); if (!m) continue
  const v = m[1].trim().replace(/^['"]|['"]$/g, '')
  if (v.length >= 14 && !/^(https?:\/\/(localhost|127\.)|fixture|niryatiq|smtp\.|imap\.)|^[a-z0-9.-]+\.(com|net|org|io|tech|app)$/.test(v)) envValues.push(v)
}
const walk = (d) => readdirSync(d).flatMap((f) => {
  if (SKIP_DIRS.has(f) || SKIP_FILES.has(f)) return []
  const p = join(d, f); const s = statSync(p)
  if (s.isDirectory()) return walk(p)
  return s.size < 2_000_000 && TEXT.has(extname(f)) && !f.startsWith('.env.') || f === '.env.example' ? [p] : []
})
const hits = []
for (const file of walk('.')) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, i) => {
    for (const [name, re] of RULES) if (re.test(line)) hits.push(`${file}:${i + 1}  rule=${name}`)
    for (const v of envValues) if (line.includes(v)) { hits.push(`${file}:${i + 1}  rule=value-from-.env`); break }
  })
}
if (hits.length) { console.error(`check:secrets FAILED (${hits.length})\n` + hits.join('\n')); process.exit(1) }
console.log(`check:secrets ok (${envValues.length} .env values checked against every text file)`)
