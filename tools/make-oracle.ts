// pnpm tsx tools/make-oracle.ts : builds oracle model answers for every fixture document (see tools/fixtures/oracle.ts).
// Offline, no key, no network. Real recordings (LLM_MODE=record, owner step H-5) are written to the same folder under the same keys.
import { rmSync } from "node:fs";
import { generateAll } from "./fixtures/generate";
import { fixtureDir } from "../src/lib/llm/fixtures";
import { writeOracle } from "./fixtures/oracle";
import { closeOcr } from "../src/lib/agents/reader/scan";

async function main() {
  if (process.argv.includes("--clean")) rmSync(fixtureDir(), { recursive: true, force: true });
  const outputs = await generateAll();
  const s = await writeOracle(outputs);
  console.log(`oracle: ${s.written} answers for ${s.documents} documents → ${fixtureDir()}`);
  if (s.unlocated.length) console.log(`  facts whose text could not be located in the document (cited tokens left empty): ${s.unlocated.length}\n  ${s.unlocated.slice(0, 12).join("\n  ")}`);
  await closeOcr();
}
main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
