// pnpm fixtures:make [--check]   Writes data/fixtures/shipments/<ref>/*, data/golden/<ref>/*.json, data/golden/<ref>/expected.json, data/fixtures/MANIFEST.json
//   --check  regenerates in memory and fails if anything on disk differs (determinism + "someone edited a fixture by hand")
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { generateAll } from "./fixtures/generate";
import { SHIPMENTS } from "./fixtures/shipments";
import { buildCanned } from "./fixtures/canned";

const DIR = "data/fixtures/shipments", GOLD = "data/golden", MANIFEST = "data/fixtures/MANIFEST.json";
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const json = (v: unknown) => JSON.stringify(v, null, 1) + "\n";

async function main() {
  const check = process.argv.includes("--check");
  const files = new Map<string, Buffer | string>();
  const outputs = await generateAll();
  const manifest: Record<string, { sha256: string; bytes: number; docType: string; via: string }> = {};
  for (const o of outputs) {
    files.set(join(DIR, o.ref, o.file), o.bytes);
    manifest[`${o.ref}/${o.file}`] = { sha256: sha(o.bytes), bytes: o.bytes.length, docType: o.docType, via: o.via };
    for (const g of o.golden) files.set(join(GOLD, o.ref, `${g.file}.json`), json(g));
  }
  for (const s of SHIPMENTS) {
    files.set(join(DIR, s.ref, "facts.json"), json({ ref: s.ref, title: s.title, control: s.control, buyer: s.buyerKey, facts: s.facts }));
    files.set(join(DIR, s.ref, "mutations.json"), json(s.mutations));
    files.set(join(GOLD, s.ref, "expected.json"), json({ ref: s.ref, control: s.control, planted: s.planted }));
  }
  files.set("data/seed/canned/SHP-118.json", json(await buildCanned(outputs)));
  files.set(MANIFEST, json(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)))));

  if (check) {
    const diffs = [...files].filter(([p, v]) => !existsSync(p) || sha(readFileSync(p)) !== sha(v)).map(([p]) => p);
    if (diffs.length) { console.error(`fixtures:make --check FAILED: ${diffs.length} file(s) differ from a fresh render:\n  ${diffs.slice(0, 20).join("\n  ")}`); process.exit(1); }
    console.log(`fixtures:make --check ok (${files.size} files identical to a fresh render)`);
    return;
  }
  for (const [p, v] of files) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, v); }
  console.log(`fixtures:make wrote ${outputs.length} documents (${outputs.reduce((a, o) => a + o.golden.length, 0)} golden labels) for ${SHIPMENTS.length} shipments`);
}
main().catch((e) => { console.error(e instanceof Error ? e.stack ?? e.message : e); process.exit(1); });
