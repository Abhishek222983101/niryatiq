import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { DocType } from "../src/lib/core/types";
import { parseEmail } from "../src/lib/agents/reader/email";

export type EvalDoc = { ref: string; file: string; fileName: string; docType: DocType; bytes: Buffer; goldenFile: string; control: boolean };
const ROOT = "data/fixtures/shipments", GOLD = "data/golden";

/** Every fixture document (and email attachments) as the Reader will see it, from disk: what the eval measures is what is shipped. */
export async function loadEvalDocs(only?: string[]): Promise<EvalDoc[]> {
  const manifest = JSON.parse(readFileSync("data/fixtures/MANIFEST.json", "utf8")) as Record<string, { docType: DocType }>;
  const out: EvalDoc[] = [];
  for (const key of Object.keys(manifest).sort()) {
    const [ref, file] = key.split("/");
    if (only && !only.includes(ref)) continue;
    const bytes = readFileSync(path.join(ROOT, ref, file));
    out.push({ ref, file, fileName: file, docType: manifest[key].docType, bytes, goldenFile: path.join(GOLD, ref, `${file}.json`), control: ref.startsWith("CTRL") });
    const att = path.join(GOLD, ref, `${file}#attachment.json`);
    if (existsSync(att)) { const e = await parseEmail(bytes); out.push({ ref, file: `${file}#attachment`, fileName: e.attachments[0].fileName, docType: "PO", bytes: e.attachments[0].bytes, goldenFile: att, control: ref.startsWith("CTRL") }); }
  }
  return out;
}
export const loadGolden = (p: string): { facts: Record<string, { raw: string; value: unknown }>; planted: string[] } => JSON.parse(readFileSync(p, "utf8"));
export const listShipments = (): string[] => readdirSync(GOLD);
export const gitSha = (): string => { try { return readFileSync(".git/HEAD", "utf8").trim(); } catch { return "no-git"; } };
