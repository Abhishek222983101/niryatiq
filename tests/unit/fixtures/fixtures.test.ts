import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import { simpleParser } from "mailparser";
import { extractText, getDocumentProxy } from "unpdf";
import sharp from "sharp";
import { generateAll, type Output } from "../../../tools/fixtures/generate";
import { buildCanned } from "../../../tools/fixtures/canned";
import { SHIPMENTS, bySlug } from "../../../tools/fixtures/shipments";
import { jsonEqual } from "@/lib/core/json";
import { compareRaw, factDef } from "@/lib/canon/fields";

let out: Output[];
const find = (ref: string, file: string) => { const o = out.find((x) => x.ref === ref && x.file === file); if (!o) throw new Error(`${ref}/${file} not generated`); return o; };
const gold = (ref: string, file: string) => { const g = out.filter((x) => x.ref === ref).flatMap((x) => x.golden).find((x) => x.file === file); if (!g) throw new Error(`no golden for ${ref}/${file}`); return g; };
const pdfText = async (b: Buffer) => (await extractText(await getDocumentProxy(new Uint8Array(b)), { mergePages: true })).text;
beforeAll(async () => { out = await generateAll(); }, 120_000);

describe("determinism", () => {
  it("every generated file matches data/fixtures/MANIFEST.json (run `pnpm fixtures:make` after changing a template)", () => {
    const manifest = JSON.parse(readFileSync("data/fixtures/MANIFEST.json", "utf8")) as Record<string, { sha256: string }>;
    expect(Object.keys(manifest).length).toBe(out.length);
    for (const o of out) expect(createHash("sha256").update(o.bytes).digest("hex"), `${o.ref}/${o.file}`).toBe(manifest[`${o.ref}/${o.file}`].sha256);
  });
  it("files on disk are what the manifest says (nobody edited a fixture by hand)", () => {
    const manifest = JSON.parse(readFileSync("data/fixtures/MANIFEST.json", "utf8")) as Record<string, { sha256: string }>;
    for (const [k, v] of Object.entries(manifest)) { const p = `data/fixtures/shipments/${k}`; expect(existsSync(p), p).toBe(true); expect(createHash("sha256").update(readFileSync(p)).digest("hex"), k).toBe(v.sha256); }
  });
  it("the canned SHP-118 file on disk is what the builder produces from these documents", async () => {
    expect(readFileSync("data/seed/canned/SHP-118.json", "utf8")).toBe(JSON.stringify(await buildCanned(out), null, 1) + "\n");
  });
  it("a second render is byte-identical (PDF, XLSX, photo, email)", async () => {
    const again = await generateAll(["SHP-118", "SHP-120"]);
    for (const o of again) expect(o.bytes.equals(find(o.ref, o.file).bytes), `${o.ref}/${o.file}`).toBe(true);
  }, 120_000);
});

describe("golden labels equal truth, except exactly where an error is planted", () => {
  const equivalent = (key: string, v: unknown, t: unknown): boolean => {
    if (jsonEqual(v, t)) return true;
    const def = factDef(key);
    if (def && (def.type === "party" || def.type === "text")) return ["match", "close"].includes(compareRaw(key, String(v), String(t)));
    if (key === "ref.lc_partial_allowed" || key === "totals.amount") return jsonEqual(v, t);
    return false;
  };
  for (const ship of SHIPMENTS) {
    it(`${ship.ref}: every printed fact normalises to the truth (planted ones differ)`, () => {
      for (const o of out.filter((x) => x.ref === ship.ref)) for (const g of o.golden) {
        const planted = new Set(ship.mutations.filter((m) => g.file.startsWith(m.doc)).map((m) => m.key));
        for (const [key, f] of Object.entries(g.facts)) {
          const truth = ship.facts[key];
          if (truth === undefined) continue; // supplementary text (e.g. LC currency) not in the truth
          if (planted.has(key)) expect(equivalent(key, f.value, truth), `${g.file} ${key}: planted value must differ from truth`).toBe(false);
          else expect(equivalent(key, f.value, truth), `${g.file} ${key}: printed ${JSON.stringify(f.raw)} → ${JSON.stringify(f.value)}, truth ${JSON.stringify(truth)}`).toBe(true);
        }
      }
    });
  }
  it("mutated facts are really printed (a mutation that prints nothing would be a silent no-op)", () => {
    for (const ship of SHIPMENTS) for (const m of ship.mutations) {
      if (m.value === null) { expect(gold(ship.ref, m.doc).facts[m.key], `${m.planted} ${m.key} must be absent`).toBeUndefined(); continue; }
      expect(gold(ship.ref, m.doc).facts[m.key], `${ship.ref}/${m.doc} must print ${m.key}`).toBeDefined();
    }
  });
});

describe("planted errors", () => {
  it("12 planted rule hits across the three live shipments, none on the controls", () => {
    const live = SHIPMENTS.filter((s) => !s.control).flatMap((s) => s.planted);
    expect(live.map((p) => p.id).sort()).toEqual(["A1", "A2", "A3", "A4", "A5", "A6", "A7", "B1", "B2", "B3", "B4", "C1"]);
    for (const c of SHIPMENTS.filter((s) => s.control)) { expect(c.planted).toEqual([]); expect(c.mutations).toEqual([]); }
  });
  it("every planted id except the derived B2 is backed by a mutation", () => {
    for (const s of SHIPMENTS) for (const p of s.planted) if (p.id !== "B2") expect(s.mutations.some((m) => m.planted === p.id), p.id).toBe(true);
  });
  it("the hero numbers are exactly as in SCENARIOS §2", () => {
    const f = bySlug("SHP-118").facts;
    expect(f).toMatchObject({ "totals.qty": "5000", "totals.amount": 1_700_000, "totals.packages": 100, "totals.gross_kg": "1840", "totals.net_kg": "1450", "totals.cbm": "9.6", "lines[0].amount": 1_020_000, "lines[1].amount": 680_000, "lines[1].unit_price": "3.4", "ref.invoice_no": "EXP/118" });
  });
});

describe("what the documents really contain", () => {
  it("hero CI: gross 1,480 (A2), line 2 at 3.20 (A4), total 16,600, 'Tuticorin' as a plain city", async () => {
    const t = await pdfText(find("SHP-118", "02-ci.pdf").bytes);
    for (const s of ["EXP/118", "1,480.000 KGS", "3.20", "6,400.00", "16,600.00", "Tuticorin", "TSA-PO-7781"]) expect(t, s).toContain(s);
    expect(t).not.toContain("1,840.000");
  });
  it("hero PL: merged title, header on row 10, carton ranges, total 4,800 in F14 and gross in H14", async () => {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(find("SHP-118", "03-pl.xlsx").bytes as never);
    const ws = wb.getWorksheet("Packing List")!;
    expect(ws.getCell("A1").master.address).toBe("A1"); expect(ws.getCell("B2").master.address).toBe("A1"); // A1:H2 merged
    expect(ws.getCell("A10").text).toBe("Carton No."); expect(ws.getCell("A11").text).toBe("1-60"); expect(ws.getCell("A12").text).toBe("61-100");
    expect(ws.getCell("D11").text).toBe("6109.90.00"); expect(ws.getCell("F11").text).toBe("3,000 PCS");
    expect(ws.getCell("F14").text).toBe("4,800"); expect(ws.getCell("H14").text).toBe("1,840.000"); expect(ws.getCell("G14").text).toBe("1,450.000");
    expect(Number(ws.getCell("F11").text.replace(/[^\d]/g, "")) + Number(ws.getCell("F12").text.replace(/[^\d]/g, ""))).toBe(5000); // the carton rows add up to 5,000 while the total says 4,800
    const goldFacts = gold("SHP-118", "03-pl.xlsx").facts;
    expect(goldFacts["totals.gross_kg"].where).toEqual({ sheet: "Packing List", ref: "H14" });
    expect(goldFacts["totals.qty"].value).toBe("4800");
  });
  it("hero GST invoice prints 118 (A5), LC prints NOT ALLOWED and the latest shipment date", async () => {
    expect(await pdfText(find("SHP-118", "05-gstinv.pdf").bytes)).toMatch(/Invoice No\.: 118\b/);
    const lc = await pdfText(find("SHP-118", "06-lc.pdf").bytes);
    for (const s of [":20:ALB/LC/26/0912", ":43P:NOT ALLOWED", ":44C:261231", ":32B:USD17000,00", ":31D:270115LONDON"]) expect(lc, s).toContain(s);
  });
  it("CHA checklist: KGS on both items (A6) and no RoSCTL (A7)", async () => {
    const t = await pdfText(find("SHP-118", "09-chk.pdf").bytes);
    expect((t.match(/\bKGS\b/g) ?? []).length).toBeGreaterThanOrEqual(2); expect(t).toContain("Drawback (DBK)"); expect(t).not.toContain("RoSCTL");
  });
  it("Germany CI carries no LUT or IGST endorsement (B1); Japan PL net > gross (C1)", async () => {
    const ci = await pdfText(find("SHP-119", "02-ci.pdf").bytes);
    expect(ci).not.toMatch(/LUT|IGST/); expect(gold("SHP-119", "02-ci.pdf").facts["comp.igst_mode"]).toBeUndefined();
    const g = gold("SHP-120", "03-pl.xlsx").facts;
    expect(Number(g["totals.net_kg"].value)).toBeGreaterThan(Number(g["totals.gross_kg"].value));
  });
  it("the supplier invoice photo is a rotated 70%-quality JPEG with readable size", async () => {
    const m = await sharp(find("SHP-118", "08-supinv.jpg").bytes).metadata();
    expect(m.format).toBe("jpeg"); expect(m.width).toBeGreaterThan(1200); expect(m.height).toBeGreaterThan(1200);
    expect(find("SHP-118", "08-supinv.jpg").bytes.length).toBeLessThan(900_000);
  });
  it("the hero PO email has the order in the body; Japan's PO is an attachment", async () => {
    const po = await simpleParser(find("SHP-118", "01-po.eml").bytes);
    expect(po.subject).toBe("Purchase order TSA-PO-7781"); expect(po.attachments).toHaveLength(0);
    expect(po.text).toMatch(/Item 1: TS-180-WHT .* 3,000 pcs @ USD 3\.40/); expect(po.text).toContain("Letter of credit");
    const jp = await simpleParser(find("SHP-120", "01-po.eml").bytes);
    expect(jp.attachments).toHaveLength(1); expect(jp.attachments[0].filename).toBe("HT-2026-088.pdf"); expect(jp.attachments[0].contentType).toBe("application/pdf");
    expect(await pdfText(jp.attachments[0].content)).toContain("HT-2026-088");
    expect(gold("SHP-120", "01-po.eml#attachment").facts["lines[0].unit_price"].value).toBe("0.085");
  });
});

describe("coverage of required fields (so DOC-001 stays quiet on clean documents)", () => {
  it("each document prints every fact the registry requires for its type, except where the real world differs", async () => {
    const { requiredFacts } = await import("@/lib/canon/fields");
    const skipForAir = new Set(["ship.load", "ship.vessel"]);
    const allMissing: string[] = [];
    for (const ship of SHIPMENTS) for (const o of out.filter((x) => x.ref === ship.ref)) {
      const g = o.golden[o.golden.length === 2 ? 1 : 0]; // the attachment golden for email+pdf, else the document itself
      const type = g.docType, n = Object.keys(g.facts).filter((k) => /^lines\[\d+\]\.qty$/.test(k)).length || ship.facts["lines[0].qty"] ? Object.keys(ship.facts).filter((k) => /^lines\[\d+\]\.qty$/.test(k)).length : 0;
      const missing: string[] = [];
      for (const def of requiredFacts(type as never)) {
        if (ship.facts["ship.mode"] === "AIR" && skipForAir.has(def.key)) continue;
        const keys = def.key.includes("[i]") ? Array.from({ length: n }, (_, i) => def.key.replace("[i]", `[${i}]`)) : [def.key];
        for (const k of keys) {
          const planted = ship.mutations.some((m) => g.file.startsWith(m.doc) && m.key === k && m.value === null);
          if (!(k in g.facts) && !planted && ship.facts[k] !== undefined) missing.push(k);
        }
      }
      if (missing.length) allMissing.push(`${ship.ref}/${g.file} (${type}): ${missing.join(", ")}`);
    }
    expect(allMissing, "documents missing facts the registry requires").toEqual([]);
  });
});
