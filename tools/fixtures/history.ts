/**
 * 40 past shipments (SCENARIOS §6), generated from a fixed seed. Deterministic: the same call always returns the same rows.
 * The Ask demo's expected answers are computed from THESE rows with the same definitions the Archivist must implement.
 */
import { dec, mul, sum, toString } from "../../src/lib/core/decimal";
import { currencyExponent } from "../../src/lib/core/money";
import * as F from "./format";

export type HistLine = { style: string; description: string; hs8: string; qty: number; uqc: string; price: string };
export type HistFinding = { ruleId: string; severity: "blocker" | "warning"; message: string };
export type HistRow = {
  ref: string; buyerKey: string; buyerName: string; country: string; exportDate: string; mode: "SEA" | "AIR"; load?: "FCL" | "LCL";
  pol: string; pod: string; incoterm: string; place: string; payment: "LC" | "TT_ADVANCE" | "TT_AFTER"; invoiceNo: string; currency: "USD";
  lines: HistLine[]; totals: { qty: number; amountMinor: number; packages: number; pcsPerPackage: number; grossKg: string; netKg: string };
  findings: HistFinding[]; title: string; summary: string;
};

function mulberry32(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

type Prod = { style: string; desc: string; hs8: string; uqc: string; price: number; netKg: number; per: number; word: string };
const TEE_W: Prod = { style: "TS-180-WHT", desc: "Men's 100% cotton knitted crew-neck T-shirt, white, 180 GSM", hs8: "61091000", uqc: "PCS", price: 3.4, netKg: 0.29, per: 50, word: "T-shirts" };
const TEE_N: Prod = { ...TEE_W, style: "TS-180-NVY", desc: "Men's 100% cotton knitted crew-neck T-shirt, navy, 180 GSM" };
const TEE_B: Prod = { ...TEE_W, style: "TS-180-BLK", desc: "Men's 100% cotton knitted crew-neck T-shirt, black, 180 GSM" };
const HOOD: Prod = { style: "HD-320-GRY", desc: "Men's cotton fleece pullover hoodie, grey, 320 GSM", hs8: "61102000", uqc: "PCS", price: 8.9, netKg: 0.55, per: 25, word: "hoodies" };
const SHIRT: Prod = { style: "SH-120-WHT", desc: "Men's cotton woven casual shirt, white, 120 GSM", hs8: "62052000", uqc: "PCS", price: 5.25, netKg: 0.25, per: 30, word: "shirts" };
const BOLT: Prod = { style: "BOLT-M8X40-A2", desc: "Stainless steel hex bolts M8x40, A2-70", hs8: "73181500", uqc: "PCS", price: 0.085, netKg: 0.048, per: 1000, word: "bolts" };
const MINIPC: Prod = { style: "MPC-N100-8G", desc: "Industrial fanless mini PC, Intel N100, 8 GB", hs8: "84714110", uqc: "NOS", price: 310, netKg: 1.2, per: 10, word: "mini PCs" };

type Plan = { buyerKey: string; buyerName: string; country: string; pod: string; place: string; mode: "SEA" | "AIR"; prods: Prod[]; dates: string[]; payment: HistRow["payment"]; incoterm: string };
const THAMES_DATES = ["2025-01-22", "2025-03-14", "2025-05-09", "2025-07-18", "2025-09-12", "2025-11-07", "2026-02-20", "2026-05-15"];
const PLANS: Plan[] = [
  { buyerKey: "thames", buyerName: "Thames Street Apparel Ltd", country: "GB", pod: "GBFXT", place: "Tuticorin", mode: "SEA", prods: [TEE_W, TEE_N, HOOD], dates: THAMES_DATES, payment: "LC", incoterm: "FOB" },
  { buyerKey: "hanami", buyerName: "Hanami Trading KK", country: "JP", pod: "JPNRT", place: "Chennai Air", mode: "AIR", prods: [BOLT, MINIPC], dates: ["2025-02-06", "2025-04-03", "2025-06-12", "2025-08-21", "2025-10-09", "2025-12-04", "2026-03-12", "2026-08-06"], payment: "TT_AFTER", incoterm: "FCA" },
  { buyerKey: "rheinwerk", buyerName: "Rheinwerk Systeme GmbH", country: "DE", pod: "DEHAM", place: "Chennai", mode: "SEA", prods: [MINIPC], dates: ["2025-03-27", "2025-06-26", "2025-09-25", "2025-12-18", "2026-03-19", "2026-06-25"], payment: "TT_ADVANCE", incoterm: "CIF" },
  { buyerKey: "gulf", buyerName: "Gulf Souq Trading LLC", country: "AE", pod: "AEJEA", place: "Tuticorin", mode: "SEA", prods: [TEE_B, SHIRT], dates: ["2025-02-13", "2025-05-22", "2025-08-14", "2025-11-20", "2026-02-12", "2026-07-16"], payment: "LC", incoterm: "CIF" },
  { buyerKey: "maple", buyerName: "Maple Leaf Outfitters Inc", country: "CA", pod: "CAVAN", place: "Tuticorin", mode: "SEA", prods: [HOOD], dates: ["2025-04-10", "2025-07-03", "2025-09-18", "2025-12-11"], payment: "TT_AFTER", incoterm: "FOB" },
  { buyerKey: "brooklyn", buyerName: "Brooklyn Basics LLC", country: "US", pod: "USNYC", place: "Tuticorin", mode: "SEA", prods: [TEE_W, TEE_B], dates: ["2026-01-15", "2026-04-09", "2026-07-30", "2026-10-22"], payment: "TT_AFTER", incoterm: "FOB" },
  { buyerKey: "nordic", buyerName: "Nordic Knit AB", country: "SE", pod: "SEGOT", place: "Tuticorin", mode: "SEA", prods: [HOOD], dates: ["2025-05-29", "2025-10-16", "2026-01-29", "2026-06-11"], payment: "LC", incoterm: "FOB" },
];

export const HISTORY_SEED = 42;
export const AS_OF = "2026-12-13"; // "today" for relative dates in the expected answers (Asia/Kolkata)

export function generateHistory(): HistRow[] {
  const rnd = mulberry32(HISTORY_SEED);
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const rows: HistRow[] = [];
  let n = 0;
  for (const plan of PLANS) {
    plan.dates.forEach((date, k) => {
      n++;
      const ref = `SHP-${String(n).padStart(3, "0")}`;
      const lines: HistLine[] = [];
      const nLines = plan.prods.length > 1 && rnd() < 0.5 ? 2 : 1;
      const chosen = nLines === 2 ? [plan.prods[0], plan.prods[1]] : [pick(plan.prods)];
      // Japan alternates bolts / mini PCs; Thames' last 2025 order was hoodies (HS 6110)
      if (plan.buyerKey === "hanami") chosen.splice(0, chosen.length, plan.prods[k % 2]);
      if (plan.buyerKey === "thames" && (k === 3 || k === 6)) chosen.splice(0, chosen.length, HOOD);
      for (const p of chosen) {
        const big = p.per >= 1000;
        const qty = big ? Math.round((6 + rnd() * 30) / 1) * 1000 : p.per >= 25 ? Math.round((40 + rnd() * 80)) * p.per : Math.round(10 + rnd() * 30) * p.per;
        const drift = 1 + (rnd() - 0.5) * 0.06; // ±3 % price drift
        lines.push({ style: p.style, description: p.desc, hs8: p.hs8, qty, uqc: p.uqc, price: toString(dec(p.price * drift), 4).replace(/(\.\d{2})\d*?0*$/, "$1") });
      }
      // Thames 6109 uses 50 pcs/carton in 7 of 8 shipments; one outlier uses 40 (the anomaly baseline for WGT-004/PRC-004 demos)
      const per = plan.buyerKey === "thames" && k === 4 ? 40 : chosen[0].per;
      const totalQty = lines.reduce((a, l) => a + l.qty, 0);
      const amounts = lines.map((l) => mul(dec(l.qty), dec(l.price)));
      const net = lines.reduce((a, l, i) => a + l.qty * (chosen[i].netKg), 0);
      const gross = net * (1.24 + rnd() * 0.05);
      const findings: HistFinding[] = [];
      const hist: HistRow = {
        ref, buyerKey: plan.buyerKey, buyerName: plan.buyerName, country: plan.country, exportDate: date, mode: plan.mode, ...(plan.mode === "SEA" ? { load: "FCL" as const } : {}),
        pol: plan.mode === "AIR" || plan.buyerKey === "rheinwerk" ? "INMAA" : "INTUT", pod: plan.pod, incoterm: plan.incoterm, place: plan.place, payment: plan.payment, invoiceNo: `EXP/${String(n).padStart(3, "0")}`, currency: "USD",
        lines, totals: { qty: totalQty, amountMinor: Number(toString(mul(sum(amounts), dec(10 ** currencyExponent("USD"))))), packages: Math.ceil(totalQty / per), pcsPerPackage: per, grossKg: toString(dec(gross.toFixed(3)), 3), netKg: toString(dec(net.toFixed(3)), 3) },
        findings, title: `${F.num(totalQty)} ${chosen[0].word} to ${F.port(plan.pod, "city")}`, summary: "",
      };
      rows.push(hist);
    });
  }
  // planted history findings (SCENARIOS §6)
  const thames = rows.filter((r) => r.buyerKey === "thames");
  for (const i of [1, 4, 6]) thames[i].findings.push({ ruleId: "WGT-002", severity: "blocker", message: `Gross weight differs: invoice ${F.num(Number(thames[i].totals.grossKg) * 0.8, 0)} kg vs packing list ${F.num(thames[i].totals.grossKg, 0)} kg.` });
  rows.filter((r) => r.buyerKey === "rheinwerk")[2].findings.push({ ruleId: "PRC-001", severity: "blocker", message: "Unit price on the invoice differs from the purchase order." });
  rows.filter((r) => r.buyerKey === "brooklyn")[1].findings.push({ ruleId: "DOC-002", severity: "blocker", message: "GST invoice number differs from the commercial invoice number." });
  for (const r of rows) {
    const goods = r.lines.map((l) => `${F.num(l.qty)} ${l.uqc} ${l.description} (HS ${l.hs8.slice(0, 4)}.${l.hs8.slice(4, 6)}) at USD ${l.price}`).join("; ");
    r.summary = `${r.ref}: ${r.buyerName} (${F.countryName(r.country)}), exported ${r.exportDate}, ${r.mode === "SEA" ? "sea FCL" : "air"} ${F.port(r.pol, "city")} to ${F.port(r.pod, "city")}. ${goods}. Total USD ${F.money(r.totals.amountMinor, "USD")}, gross ${F.num(r.totals.grossKg, 0)} kg.${r.findings.length ? ` Issues found: ${r.findings.map((f) => f.ruleId).join(", ")}.` : ""}`;
  }
  return rows;
}

// ---------------- expected answers for the Ask demo ----------------
const year = (d: string) => Number(d.slice(0, 4));
export type Expected = { id: string; question: string; askQuery: Record<string, unknown>; expect: { kind: "count" | "sum" | "list"; value: number | string[]; extra?: Record<string, number | string> } };

export function expectedAnswers(rows: HistRow[]): Expected[] {
  const lastYear = year(AS_OF) - 1, thisYear = year(AS_OF);
  const jp25 = rows.filter((r) => r.country === "JP" && year(r.exportDate) === lastYear);
  const thamesWgt = rows.filter((r) => r.buyerKey === "thames" && r.findings.some((f) => f.ruleId === "WGT-002"));
  const gb26tees = rows.filter((r) => r.country === "GB" && year(r.exportDate) === thisYear);
  const de = rows.filter((r) => r.country === "DE");
  const totalQty = (rs: HistRow[], hs4?: string) => rs.reduce((a, r) => a + r.lines.filter((l) => !hs4 || l.hs8.startsWith(hs4)).reduce((b, l) => b + l.qty, 0), 0);
  const value = (rs: HistRow[]) => rs.reduce((a, r) => a + r.totals.amountMinor, 0);
  return [
    { id: "ask-1", question: "What did we ship to Japan last year?", askQuery: { metric: "count", filters: { country: "JP", relative: "last_year" } }, expect: { kind: "count", value: jp25.length, extra: { totalQty: totalQty(jp25), totalValueMinor: value(jp25) } } },
    { id: "ask-2", question: "Show every shipment to Thames Street Apparel that had a weight problem", askQuery: { metric: "list", filters: { buyer: "Thames Street Apparel", ruleId: "WGT-002" } }, expect: { kind: "list", value: thamesWgt.map((r) => r.ref) } },
    { id: "ask-3", question: "How many T-shirts did we ship to the UK this year?", askQuery: { metric: "sum_qty", filters: { country: "GB", hsPrefix: "6109", relative: "this_year" } }, expect: { kind: "sum", value: totalQty(gb26tees, "6109") } },
    { id: "ask-4", question: "What is the total value of our shipments to Germany?", askQuery: { metric: "sum_value", filters: { country: "DE" } }, expect: { kind: "sum", value: value(de) } },
    { id: "ask-5", question: "How many shipments have we sent to Germany?", askQuery: { metric: "count", filters: { country: "DE" } }, expect: { kind: "count", value: de.length } },
  ];
}
