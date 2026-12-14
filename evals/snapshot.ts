// A fixture shipment as the Examiner sees it: every document read by the real Reader (LLM_MODE=fixture), plus the exporter master facts. Shared by eval:findings and the tests.
import { extractObservations } from "../src/lib/agents/reader";
import { parseBytes } from "../src/lib/agents/reader/parse";
import { cartonSums } from "../src/lib/agents/examiner/cartons";
import type { CartonSums, Obs, Snapshot } from "../src/lib/agents/examiner/types";
import { bySlug } from "../tools/fixtures/shipments";
import { loadEvalDocs } from "./lib";

export async function snapshotFor(ref: string): Promise<{ snap: Snapshot; fileOf: Map<string, string> }> {
  const docs = (await loadEvalDocs([ref])).filter((d) => d.docType !== "EMAIL" || d.file.includes("#"));
  const snapDocs: Snapshot["docs"] = [], obs: Obs[] = [], cartons: Record<string, CartonSums> = {};
  const fileOf = new Map<string, string>();
  for (const d of docs) {
    const id = `doc:${d.file}`; fileOf.set(id, d.file);
    const parsed = await parseBytes(d.bytes, d.fileName);
    const rep = await extractObservations(parsed.text, d.docType, { documentId: id, png: parsed.png });
    snapDocs.push({ id, docType: d.docType, fileName: d.file });
    rep.observations.forEach((o, i) => obs.push({ id: `${id}:${i}`, documentId: id, factKey: o.factKey, lineNo: o.lineNo, raw: o.raw, value: o.value, confidence: o.confidence, grounded: o.grounded }));
    if (d.docType === "PL") { const c = cartonSums(parsed.text); if (c) cartons[id] = c; }
  }
  // master facts (verified, authority MASTER): the exporter's own record and the IGST mode, from the shipment's truth file
  const truth = bySlug(ref).facts as Record<string, unknown>;
  const facts: Snapshot["facts"] = {};
  for (const k of ["exporter.name", "exporter.address", "exporter.iec", "exporter.gstin", "exporter.ad_code", "comp.igst_mode", "comp.lut_ref"]) if (truth[k] !== undefined) facts[k] = { value: truth[k], status: "verified", authority: "MASTER" };
  return { snap: { docs: snapDocs, obs, facts, cartons, now: new Date("2026-12-13T09:00:00Z"), mode: (truth["ship.mode"] as "SEA" | "AIR") ?? null }, fileOf };
}

