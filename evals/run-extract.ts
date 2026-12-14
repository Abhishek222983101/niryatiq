// pnpm eval:extract  → evals/reports/extraction.json (SPEC §12, D-F30)
// Reads every fixture document with the real Reader in LLM_MODE=fixture and compares each extracted value with the golden label.
// status is "final" ONLY when every model answer used was a real recording (H-5). Oracle answers prove the pipeline, not accuracy.
import { writeFileSync } from "node:fs";
import { extractObservations } from "../src/lib/agents/reader";
import { parseBytes } from "../src/lib/agents/reader/parse";
import { closeOcr } from "../src/lib/agents/reader/scan";
import { compareObservation, factDef } from "../src/lib/canon/fields";
import { gitSha, loadEvalDocs, loadGolden } from "./lib";

type Tally = { fields: number; correct: number };
const bump = (t: Record<string, Tally>, k: string, ok: boolean) => { (t[k] ??= { fields: 0, correct: 0 }).fields++; if (ok) t[k].correct++; };
const acc = (t: Tally) => ({ ...t, accuracy: t.fields ? Math.round((t.correct / t.fields) * 1000) / 1000 : null });

async function main() {
  const docs = await loadEvalDocs();
  const byFormat: Record<string, Tally> = {}, byGroup: Record<string, Tally> = {}, byDoc: Record<string, Tally & { missing: string[]; wrong: string[] }> = {};
  let fields = 0, correct = 0, grounded = 0, observed = 0, extra = 0;
  const sources = new Set<string>();
  for (const d of docs) {
    const parsed = await parseBytes(d.bytes, d.fileName);
    const rep = await extractObservations(parsed.text, d.docType, { documentId: `eval:${d.ref}/${d.file}`, png: parsed.png });
    sources.add(rep.sources.llmSource);
    const golden = loadGolden(d.goldenFile).facts;
    const fmt = parsed.kind === "image" ? "scan" : parsed.kind === "csv" ? "xlsx" : parsed.kind;
    const got = new Map(rep.observations.map((o) => [o.factKey, o]));
    const rec = (byDoc[`${d.ref}/${d.file}`] = { fields: 0, correct: 0, missing: [] as string[], wrong: [] as string[] });
    for (const [key, g] of Object.entries(golden)) {
      const o = got.get(key);
      const verdict = o && o.value !== null ? compareObservation(key, { raw: o.raw, value: o.value }, { raw: g.raw, value: g.value }) : "unavailable";
      const ok = verdict === "match" || verdict === "close";
      fields++; if (ok) correct++; rec.fields++; if (ok) rec.correct++; else (o ? rec.wrong : rec.missing).push(key);
      bump(byFormat, fmt, ok); bump(byGroup, key.replace(/\[\d+\]/, "[]").split(".")[0], ok);
    }
    for (const o of rep.observations) { observed++; if (o.grounded) grounded++; if (!(o.factKey in golden)) extra++; }
  }
  const real = sources.size > 0 && [...sources].every((s) => s === "recorded");
  const report = {
    status: real ? "final" : "pending", generatedAt: new Date().toISOString(), command: "pnpm eval:extract", gitSha: gitSha(),
    note: real ? "all model answers were real recordings" : `model answers are ${[...sources].join("/")}: they prove the pipeline, not accuracy. Record with the owner's approval (H-5), then rerun.`,
    answerSources: [...sources],
    overall: { fields, correct, accuracy: Math.round((correct / fields) * 1000) / 1000, grounded, observations: observed, groundingRate: Math.round((grounded / observed) * 1000) / 1000, extraObservations: extra },
    byFormat: Object.fromEntries(Object.entries(byFormat).map(([k, v]) => [k, acc(v)])), byGroup: Object.fromEntries(Object.entries(byGroup).map(([k, v]) => [k, acc(v)])),
    worstDocuments: Object.entries(byDoc).filter(([, v]) => v.correct < v.fields).map(([k, v]) => ({ doc: k, ...acc(v) })).sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1)).slice(0, 10),
  };
  writeFileSync("evals/reports/extraction.json", JSON.stringify(report, null, 1) + "\n");
  console.log(`eval:extract (${report.status}) ${correct}/${fields} fields = ${(report.overall.accuracy * 100).toFixed(1)}%, grounded ${(report.overall.groundingRate * 100).toFixed(1)}%  sources: ${[...sources].join(",")}`);
  console.log("byFormat:", JSON.stringify(Object.fromEntries(Object.entries(byFormat).map(([k, v]) => [k, `${v.correct}/${v.fields}`]))));
  for (const w of report.worstDocuments) console.log(`  ${w.doc}: ${w.correct}/${w.fields}   missing: ${byDoc[w.doc].missing.join(", ") || "-"}   wrong: ${byDoc[w.doc].wrong.join(", ") || "-"}`);
  void factDef;
  await closeOcr();
}
main().catch((e) => { console.error(e instanceof Error ? e.stack : e); process.exit(1); });
