// check:platform (P10.5): the panel builds under 30 KB and loads in a browser, the OpenAPI document is valid, the docs and llms.txt are complete, MCP lists its tools.
//   pnpm check:platform          everything (needs Chrome for the panel test)
//   pnpm check:platform --fast   skips the browser test
import { spawnSync } from 'node:child_process'

const fast = process.argv.includes('--fast')
const run = (label, cmd, args, env = {}) => {
  console.log(`\n${label}`)
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (r.status !== 0) { console.error(`\ncheck:platform FAILED at: ${label}`); process.exit(r.status ?? 1) }
}
run('1. panel build', 'node', ['tools/build-panel.mjs'])
run('2. openapi, docs, llms.txt, mcp', 'npx', ['tsx', 'tools/check-platform.ts'])
if (!fast) run('3. panel loads and works in Chrome (mocked API)', 'npx', ['playwright', 'test', '-c', 'tests/e2e/t3.playwright.config.ts', 'panel.spec.ts', '--project=desktop', '--reporter=line'], { BASE_URL: 'http://localhost:9' })
console.log('\ncheck:platform green')
