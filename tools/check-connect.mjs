// pnpm check:connect : the one command every terminal runs before saying "my range is done", and T1 runs at every integration step.
// typecheck + unit tests + contract tests + import boundaries + secrets + docs. Prints what is still unbuilt per owner.
import { spawnSync } from "node:child_process";

const steps = [
  ["typecheck", "pnpm", ["typecheck"]],
  ["unit + contract tests", "pnpm", ["exec", "vitest", "run", "--reporter=dot"]],
  ["import boundaries", "node", ["tools/check-boundaries.mjs"]],
  ["secrets", "node", ["tools/check-secrets.mjs"]],
  ["docs", "node", ["tools/check-docs.mjs"]],
];
const quiet = new Set(["docs"]); // check-docs prints a friendly tip even when it passes
let failed = 0;
for (const [name, cmd, args] of steps) {
  const t = Date.now();
  const r = spawnSync(cmd, args, { encoding: "utf8", env: { ...process.env, FORCE_COLOR: "0" } });
  const ok = r.status === 0;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  if (!ok) { failed++; if (!quiet.has(name) || r.status !== 0) console.log((r.stdout + r.stderr).split("\n").filter((l) => !/^\s+at |Vite config|__dirname|VITE_CONFIG/.test(l)).slice(-40).join("\n")); }
  else if (name.startsWith("unit")) {
    const m = r.stdout.match(/Tests\s+(.*)/); if (m) console.log(`      ${m[1].trim()}`);
    for (const l of r.stdout.split("\n")) if (/^(contract:|jobs:|\s+t[13] pending)/.test(l)) console.log("      " + l.trim());
  }
}
console.log(failed ? `\ncheck:connect FAILED (${failed} step${failed > 1 ? "s" : ""})` : "\ncheck:connect ok");
process.exit(failed ? 1 : 0);
