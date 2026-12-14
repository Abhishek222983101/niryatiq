// Creates a `501 E_NOT_BUILT` route file for every endpoint in the registry that has no route file yet.
// Never overwrites an existing file. Run: pnpm tsx tools/scaffold-routes.ts
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { endpointsByRouteFile } from "../src/lib/platform/endpoints";

let created = 0;
for (const [file, defs] of endpointsByRouteFile()) {
  if (existsSync(file)) continue;
  mkdirSync(dirname(file), { recursive: true });
  const lines = defs.map((d) => `export const ${d.method} = notBuilt("${d.id}");`);
  writeFileSync(file, `// STUB (P1.4): not connected yet. Owner ${[...new Set(defs.map((d) => d.owner))].join("/")}, phase ${[...new Set(defs.map((d) => d.phase))].join("/")}.\n// Replace \`notBuilt(...)\` with \`route(...)\` from "@/lib/platform/route" when the phase is built.\nimport { notBuilt } from "@/lib/platform/route";\n\n${lines.join("\n")}\n`);
  created++;
}
console.log(`scaffold-routes: created ${created} route files`);
