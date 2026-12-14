// pnpm check:i1 [--e2e]   Integration readiness (I1: UI ⇄ API, I2: + T3's modules). Fast by default; --e2e also runs the browser specs on a production build.
// Reports: stand-in flag, endpoints still unbuilt per owner, ASSUME: lines in LANE-NOTES, then typecheck + contract/flow tests + boundaries + secrets.
// --e2e needs the dev DB seeded (pnpm db:seed --reset --canned) and WIPES the live demo data there: say so before you run it.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const e2e = process.argv.includes("--e2e");
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith("route.ts") ? [p] : []; });
const ep = readFileSync("src/lib/platform/endpoints.ts", "utf8");
const owner = Object.fromEntries([...ep.matchAll(/id: "([a-z_.]+)"[^\n]*?owner: "(t[123])"[^\n]*?phase: "([^"]+)"/g)].map((m) => [m[1], { owner: m[2], phase: m[3] }]));
const pending = [];
for (const f of walk("src/app/api")) for (const m of readFileSync(f, "utf8").matchAll(/=\s*notBuilt\(\s*["']([a-z_.]+)["']/g)) pending.push(m[1]);

console.log("== I1 / I2 readiness");
console.log(`stand-in API in the UI: ${process.env.NEXT_PUBLIC_NQ_SOURCE ? `ON (${process.env.NEXT_PUBLIC_NQ_SOURCE}) ← unset NEXT_PUBLIC_NQ_SOURCE for I1` : "off (UI talks to the real API)"}`);
console.log(`endpoints still 501: ${pending.length}`);
for (const o of ["t1", "t2", "t3"]) { const ids = pending.filter((id) => owner[id]?.owner === o); if (ids.length) console.log(`  ${o}: ${ids.map((id) => `${id}[${owner[id].phase}]`).join(" ")}`); }
const notes = readFileSync("docs/04-DELIVERY/LANE-NOTES.md", "utf8").split("\n").filter((l) => /ASSUME:/.test(l) && !/^\s*[`|]/.test(l));
console.log(`ASSUME: lines in LANE-NOTES to verify: ${notes.length}`); for (const n of notes) console.log("  - " + n.slice(0, 160));

const steps = [
  ["typecheck", "pnpm", ["typecheck"]],
  ["contract + flow tests (every endpoint, the whole demo flow)", "pnpm", ["exec", "vitest", "run", "tests/contract", "--reporter=dot"]],
  ["import boundaries", "node", ["tools/check-boundaries.mjs"]],
  ["secrets", "node", ["tools/check-secrets.mjs"]],
  ...(e2e ? [["production build", "pnpm", ["build"]], ["browser specs: register, workspace, hero (real API)", "pnpm", ["exec", "playwright", "test", "tests/e2e/register.spec.ts", "tests/e2e/workspace.spec.ts", "tests/e2e/hero.spec.ts", "--project=desktop"]]] : []),
];
let failed = 0;
for (const [name, cmd, args] of steps) {
  const t = Date.now(); const r = spawnSync(cmd, args, { encoding: "utf8", env: { ...process.env, FORCE_COLOR: "0", NEXT_PUBLIC_NQ_SOURCE: "" } });
  const ok = r.status === 0; console.log(`${ok ? "PASS" : "FAIL"}  ${name}  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  if (ok) { const m = r.stdout.match(/Tests\s+(.*)/); if (m && name.startsWith("contract")) console.log(`      ${m[1].trim()}`); }
  else { failed++; console.log((r.stdout + r.stderr).split("\n").filter((l) => !/^\s+at |Vite config|__dirname|VITE_CONFIG/.test(l)).slice(-30).join("\n")); }
}
console.log(failed ? `\ncheck:i1 FAILED (${failed})` : `\ncheck:i1 ok${e2e ? "" : " (browser specs not run: add --e2e)"}`);
process.exit(failed ? 1 : 0);
