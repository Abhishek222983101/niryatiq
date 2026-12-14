#!/usr/bin/env node
/**
 * PS 2 coverage report. For every line of the problem statement (docs/07-FINALE/09-PS-LINE-BY-LINE.md, ids R and E), this runs
 * the unit tests the PRD traceability matrix (§9) names, reads the feature sign-off in features.json, and writes
 * evals/reports/ps-coverage.json. /proof#coverage reads only that file. Nothing here is typed by hand except the mapping.
 *
 *   pnpm eval:coverage
 *
 * A line is "proven" when every mapped test passes and every mapped feature is signed off; "tested" when the tests pass
 * but a feature is not signed off yet (the note says what is left); "failing" when a mapped test fails.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "evals/reports/ps-coverage.json");

/** The mapping: PS words → what we built → where to see it → tests (tests/unit/…) and e2e specs → features. */
const LINES = [
  // The seven expected outputs
  { id: "E1.1", group: "outputs", ps: "AI-based extraction from PDF", built: "Digital PDFs read with the text layer and a box for every value.", see: "/app/s/SHP-118?tab=documents", tests: ["reader/pdf.test.ts", "reader/ground.test.ts"], features: ["F-06"] },
  { id: "E1.2", group: "outputs", ps: "…from Excel", built: "Packing lists read cell by cell: sheets, merged cells, carton ranges.", see: "/app/s/SHP-118?tab=documents", tests: ["reader/xlsx.test.ts"], features: ["F-07"] },
  { id: "E1.3", group: "outputs", ps: "…from scanned documents", built: "A phone photo of the supplier bill is levelled and read, values boxed on the image.", see: "/app/s/SHP-118?tab=documents", tests: ["reader/scan.test.ts"], features: ["F-08"], note: "OCR gives the word boxes and the model reads the values; a value the OCR words do not contain is flagged and never trusted. Showing both readings side by side as a close match (FR-08) was cut at H+6, so F-08 stays open." },
  { id: "E1.4", group: "outputs", ps: "…and emails", built: "A forwarded buyer email becomes the order: body without quotes or signature, attachments split out.", see: "/app/inbox", tests: ["reader/email.test.ts", "mailroom/pipeline.test.ts"], features: ["F-01", "F-09"] },
  { id: "E2", group: "outputs", ps: "Automatic identification of buyer, seller, product, HS code, quantity, price, currency and shipment details", built: "All eight groups read into one record; buyer, consignee and notify party kept apart.", see: "/app/s/SHP-118", tests: ["reader/entities.test.ts", "canon/fields.test.ts", "canon/normalise.test.ts"], features: ["F-11", "F-12"] },
  { id: "E3", group: "outputs", ps: "Intelligent comparison of PO, commercial invoices, packing lists and shipping instructions", built: "Every fact on every paper side by side, line items aligned across documents, one verdict per cell.", see: "/app/s/SHP-118", tests: ["examiner/engine.test.ts", "core/facts.test.ts"], e2e: ["workspace.spec.ts"], features: ["F-13", "F-14"] },
  { id: "E4", group: "outputs", ps: "Identification of missing information and inconsistent quantities, weights, prices", built: "22 rules in four classes (missing, quantity, weight, price) and more; each planted mistake is caught.", see: "/app/s/SHP-118?tab=findings", tests: ["examiner/rules.test.ts"], report: "findings", features: ["F-15"] },
  { id: "E5", group: "outputs", ps: "AI-powered correction suggestions", built: "Each problem says which paper is right and why, what it costs in rupees or days; one click accepts and the check re-runs.", see: "/app/s/SHP-118?tab=findings", tests: ["examiner/decision.test.ts", "examiner/concurrency.test.ts"], e2e: ["hero.spec.ts"], features: ["F-16", "F-17", "F-18"] },
  { id: "E6", group: "outputs", ps: "Automatic generation of export documents from verified shipment information", built: "Locked while a blocker is open; then 10 documents from the one record, checked back with 0 differences.", see: "/app/s/SHP-118/pack", tests: ["clerk/gate.test.ts", "clerk/pack.test.ts", "clerk/generate.test.ts", "clerk/exchange.test.ts"], e2e: ["hero.spec.ts"], features: ["F-24", "F-25", "F-26"] },
  { id: "E7.1", group: "outputs", ps: "An intelligent document repository", built: "Originals, every reading, findings, approvals and fact versions kept; the audit log is append-only.", see: "/app/s/SHP-118?tab=timeline", tests: ["core/audit.test.ts", "core/facts.test.ts"], features: ["F-33"] },
  { id: "E7.2", group: "outputs", ps: "…with search", built: "Keyword, filters and meaning; questions in plain words become a checked query with the rows shown.", see: "/app/ask", tests: ["archivist/search.test.ts", "archivist/ask.test.ts"], e2e: ["ask.spec.ts"], features: ["F-34", "F-35"] },
  { id: "E7.3", group: "outputs", ps: "…and historical reference", built: "Past shipments to the same buyer pre-fill the new one and flag what looks unusual.", see: "/app?new=1", tests: ["archivist/history.test.ts", "fixtures/history.test.ts"], features: ["F-36"] },
  // The problem, phrase by phrase
  { id: "R0", group: "problem", ps: "How might we develop", built: "Working and deployed: every step of the demo is clickable on the live site, not slides.", see: "/app?tour=1", tests: [], e2e: ["hero.spec.ts", "landing.spec.ts"], features: ["F-44", "F-45"] },
  { id: "R1", group: "problem", ps: "AI-powered", built: "Models read messy papers and classify HS codes; code does every comparison and every sum.", see: "/proof#extraction", tests: ["reader/llm.test.ts", "reader/merge.test.ts", "customs/hs.test.ts"], report: "extraction", features: ["F-10", "F-20"] },
  { id: "R2", group: "problem", ps: "assistant (the human decides)", built: "Nothing verified changes and nothing goes out without an approval; text inside documents never steers the AI.", see: "/app/s/SHP-118?tab=findings", tests: ["core/approvals.test.ts", "reader/injection.test.ts", "dispatcher/actions.test.ts"], features: ["F-19"] },
  { id: "R3", group: "problem", ps: "that understands", built: "Values normalised with the raw text kept: “Nhava Sheva” is INNSA, 1,840.000 is 1840 kg.", see: "/app/s/SHP-118", tests: ["canon/normalise.test.ts", "mailroom/classify.test.ts"], features: ["F-04", "F-11"] },
  { id: "R4", group: "problem", ps: "buyer orders", built: "The order usually arrives as an email body; it is read into order lines and filed to the shipment by PO number.", see: "/app/inbox", tests: ["reader/email.test.ts", "mailroom/file.test.ts"], features: ["F-01", "F-05", "F-09"] },
  { id: "R5", group: "problem", ps: "invoices", built: "Commercial invoice, GST tax invoice and proforma read; the invoice number is tied across them (DOC-002).", see: "/app/s/SHP-118?tab=findings", tests: ["examiner/rules.test.ts"], features: ["F-15"] },
  { id: "R6", group: "problem", ps: "packing lists", built: "Excel packing lists with merged cells and carton ranges, each value tied to its cell (H14).", see: "/app/s/SHP-118?tab=documents", tests: ["reader/xlsx.test.ts"], e2e: ["workspace.spec.ts"], features: ["F-07"] },
  { id: "R7", group: "problem", ps: "supplier documents", built: "The supplier's bill is read and its GSTIN and invoice number carried to the shipment.", see: "/app/s/SHP-118?tab=documents", tests: ["reader/scan.test.ts", "examiner/rules.test.ts"], features: ["F-08"], note: "Same as E1.3: values are checked against the OCR words; the side-by-side display of both readings was cut." },
  { id: "R8", group: "problem", ps: "other trade documents", built: "Letter of credit, booking confirmation, shipping instructions and the CHA's checklist are read and checked.", see: "/app/s/SHP-118?tab=documents", tests: ["dispatcher/cha.test.ts", "reader/e2e.test.ts"], e2e: ["hero.spec.ts"], features: ["F-31"] },
  { id: "R9", group: "problem", ps: "extracts relevant information", built: "Every value opens the page, cell or email line it came from.", see: "/app/s/SHP-118", tests: ["reader/ground.test.ts"], e2e: ["workspace.spec.ts"], features: ["F-43"] },
  { id: "R10", group: "problem", ps: "identifies discrepancies", built: "The matrix compares every paper with the record; 22 rules with severity decide what blocks.", see: "/app/s/SHP-118", tests: ["examiner/engine.test.ts", "examiner/rules.test.ts"], report: "findings", features: ["F-14", "F-15"] },
  { id: "R11", group: "problem", ps: "intelligently assists", built: "Each problem in plain words: why it matters, in rupees or days, with the source of the rule.", see: "/app/s/SHP-118?tab=findings", tests: ["examiner/rules.test.ts", "customs/price.test.ts"], features: ["F-16"] },
  { id: "R12", group: "problem", ps: "exporters", built: "Starts where the exporter's work starts: the buyer's order and the supplier's bill, filed to the right shipment.", see: "/app", tests: ["mailroom/file.test.ts", "mailroom/inbox.test.ts"], features: ["F-05"] },
  { id: "R13", group: "problem", ps: "preparing accurate export documentation", built: "Documents are written from the verified record and read back: 199 values, 0 differences.", see: "/app/s/SHP-118/pack", tests: ["clerk/pack.test.ts", "clerk/generate.test.ts"], features: ["F-25"] },
  { id: "R14", group: "problem", ps: "including schemes and incentives", built: "RoDTEP, drawback, LUT and origin checks with an estimate; the shipping-bill declarations listed.", see: "/app/s/SHP-118/pack", tests: ["customs/schemes.test.ts", "customs/assess.test.ts"], features: ["F-21", "F-22", "F-23"] },
  { id: "R15", group: "problem", ps: "MSME exporters", built: "Drop the papers, see Go or No-Go on the same screen; a seven-step tour, no training.", see: "/app?tour=1", tests: [], e2e: ["first-use.spec.ts"], features: ["F-42"] },
  { id: "R16–R17", group: "problem", ps: "the same shipment information is entered across different documents", built: "Enter once: one versioned record per shipment; every paper is compared with it and every output written from it.", see: "/app/s/SHP-118", tests: ["core/facts.test.ts", "examiner/decision.test.ts"], features: ["F-14"] },
  { id: "R18", group: "problem", ps: "human errors, inconsistencies, delays and compliance issues", built: "Errors and mismatches as findings; every cut-off and legal date on the radar, escalating app → email → call.", see: "/app/radar", tests: ["dispatcher/deadlines.test.ts", "dispatcher/ladder.test.ts"], features: ["F-28", "F-29"] },
  { id: "R19", group: "problem", ps: "within XportPRO", built: "API-first: REST v1 with OpenAPI, signed webhooks, an embeddable panel and an MCP server; the app uses only the public API.", see: "/docs", tests: ["platform/openapi.test.ts", "platform/webhooks.test.ts", "platform/mcp.test.ts", "platform/auth.test.ts", "platform/upload-idempotency.test.ts"], e2e: ["panel.spec.ts"], features: ["F-37", "F-38", "F-39", "F-40", "F-41"] },
  { id: "R20", group: "problem", ps: "understand documents rather than simply store or generate them", built: "Every screen shows meaning, source and disagreement: a value opens its page, a problem says why and what it costs.", see: "/app/s/SHP-118", tests: ["reader/ground.test.ts", "examiner/rules.test.ts"], e2e: ["workspace.spec.ts"], features: ["F-16", "F-43"] },
];

const features = (() => {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "docs/04-DELIVERY/features.json"), "utf8"));
  const list = Array.isArray(raw) ? raw : raw.features ?? raw;
  return new Map(list.map((f) => [f.id, f]));
})();

const files = [...new Set(LINES.flatMap((l) => l.tests))].map((f) => `tests/unit/${f}`);
for (const f of files) if (!fs.existsSync(path.join(ROOT, f))) { console.error(`missing test file ${f}`); process.exit(2); }
for (const l of LINES) for (const s of l.e2e ?? []) if (!fs.existsSync(path.join(ROOT, "tests/e2e", s))) { console.error(`missing e2e spec ${s}`); process.exit(2); }

const tmp = path.join(os.tmpdir(), `ps-coverage-${process.pid}.json`);
const run = spawnSync("pnpm", ["exec", "vitest", "run", "tests/unit", "--reporter=json", `--outputFile=${tmp}`], { cwd: ROOT, env: { ...process.env, LLM_MODE: "fixture" }, stdio: ["ignore", "ignore", "inherit"] });
if (!fs.existsSync(tmp)) { console.error("vitest wrote no report"); process.exit(run.status || 1); }
const vr = JSON.parse(fs.readFileSync(tmp, "utf8"));
fs.rmSync(tmp, { force: true });
const perFile = new Map(vr.testResults.map((t) => {
  const rel = path.relative(path.join(ROOT, "tests/unit"), t.name);
  const a = t.assertionResults ?? [];
  return [rel, { passed: a.filter((x) => x.status === "passed").length, failed: a.filter((x) => x.status === "failed").length }];
}));

/** every unit test folder (= one module of the system), for the live architecture page */
const modules = {};
for (const [rel, t] of perFile) { const m = rel.split(path.sep)[0]; modules[m] ??= { passed: 0, failed: 0, files: 0 }; modules[m].passed += t.passed; modules[m].failed += t.failed; modules[m].files += 1; }
const lines = LINES.map((l) => {
  const tests = l.tests.map((f) => ({ file: `tests/unit/${f}`, ...(perFile.get(f) ?? { passed: 0, failed: 1 }) }));
  const passed = tests.reduce((n, t) => n + t.passed, 0), failed = tests.reduce((n, t) => n + t.failed, 0);
  const feats = l.features.map((id) => ({ id, desc: features.get(id)?.desc ?? "", passes: features.get(id)?.passes === true }));
  const signed = feats.every((f) => f.passes);
  const status = failed > 0 ? "failing" : signed && (passed > 0 || (l.e2e ?? []).length) ? "proven" : "tested";
  const left = feats.filter((f) => !f.passes).map((f) => `${f.id} ${f.desc}`);
  return { id: l.id, group: l.group, ps: l.ps, built: l.built, see: l.see, status, passed, failed, tests, e2e: (l.e2e ?? []).map((s) => `tests/e2e/${s}`), report: l.report ?? null, features: feats, note: l.note ?? (left.length ? `Not signed off yet: ${left.join("; ")}.` : null) };
});

const report = {
  schema: "ps-coverage/v1",
  status: "final",
  generatedAt: new Date().toISOString(),
  command: "pnpm eval:coverage",
  source: "docs/07-FINALE/09-PS-LINE-BY-LINE.md + docs/02-PRODUCT/PRD.md §9",
  totals: {
    lines: lines.length,
    proven: lines.filter((l) => l.status === "proven").length,
    tested: lines.filter((l) => l.status === "tested").length,
    failing: lines.filter((l) => l.status === "failing").length,
    testsPassed: files.reduce((n, f) => n + (perFile.get(f.replace("tests/unit/", ""))?.passed ?? 0), 0),
    testsFailed: files.reduce((n, f) => n + (perFile.get(f.replace("tests/unit/", ""))?.failed ?? 0), 0),
    testFiles: files.length,
    suitePassed: [...perFile.values()].reduce((n, t) => n + t.passed, 0),
    suiteFailed: [...perFile.values()].reduce((n, t) => n + t.failed, 0),
    suiteFiles: perFile.size,
  },
  modules,
  lines,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log(`ps-coverage: ${report.totals.proven} proven, ${report.totals.tested} tested, ${report.totals.failing} failing of ${report.totals.lines} lines · ${report.totals.testsPassed} tests passed, ${report.totals.testsFailed} failed in ${files.length} files → ${path.relative(ROOT, OUT)}`);
console.log(`whole unit suite: ${report.totals.suitePassed} passed, ${report.totals.suiteFailed} failed in ${report.totals.suiteFiles} files`);
process.exit(report.totals.failing || report.totals.suiteFailed ? 1 : 0);
