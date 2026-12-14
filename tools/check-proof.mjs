#!/usr/bin/env node
/**
 * pnpm check:proof  (owner T2, P11.5, FR-45 / AC-13)
 * Fetches the landing page and /proof from BASE_URL and compares every number the site shows as a measured result with the report file it came from.
 *   - Every element with data-proof="<key>" data-proof-raw="<value>" is resolved in the report named by the first part of the key
 *       findings.* -> evals/reports/findings.json   extraction.* -> evals/reports/extraction.json
 *       latency.*  -> evals/reports/latency.json    hs.*         -> ml/reports/hs-v1.json
 *     (array steps match an element's ruleId / mode / id / numeric index). The value must equal data-proof-raw and the printed text must be that value rounded.
 *   - A report that is missing or not final must have no data-proof elements on the pages (pending shows no figure).
 *   - A final report must appear on /proof at least once.
 *   - A percentage printed outside a data-proof element (other than 5 % and 95 %) fails: no hand-typed results.
 * Exit 0 ok, 1 mismatch, 2 site unreachable. Usage: BASE_URL=http://localhost:3000 pnpm check:proof
 */
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const FILES = { findings: "evals/reports/findings.json", extraction: "evals/reports/extraction.json", latency: "evals/reports/latency.json", hs: "ml/reports/hs-v1.json", coverage: "evals/reports/ps-coverage.json" };
const PAGES = ["/", "/proof"];
const ALLOWED_PCT = new Set(["5", "95"]);

const reports = {};
for (const [k, f] of Object.entries(FILES)) {
  try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); reports[k] = j.status === "final" ? j : null; } catch { reports[k] = null; }
}

const decode = (s) => s.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, " ").trim();

/** Elements carrying data-proof. Handles nested same-name tags by counting depth. */
function proofElements(html) {
  const out = [];
  const open = /<(span|text|tspan|td|p|dd)\b([^>]*\bdata-proof="([^"]*)"[^>]*)>/g;
  let m;
  while ((m = open.exec(html))) {
    const [, tag, attrs, key] = m;
    const rawM = /data-proof-raw="([^"]*)"/.exec(attrs);
    const re = new RegExp(`<(/?)${tag}\\b[^>]*?(/?)>`, "g");
    re.lastIndex = open.lastIndex;
    let depth = 1, end = html.length, t;
    while ((t = re.exec(html))) { if (t[2] === "/") continue; depth += t[1] ? -1 : 1; if (depth === 0) { end = t.index; break; } }
    out.push({ key, raw: rawM ? rawM[1] : null, text: decode(html.slice(open.lastIndex, end)), start: m.index, end: re.lastIndex });
  }
  return out;
}

function resolve(report, parts) {
  let cur = report;
  for (const p of parts) {
    if (cur == null) return undefined;
    if (Array.isArray(cur)) {
      const byId = cur.find((e) => e && (e.ruleId === p || e.mode === p || e.id === p || e.ref === p));
      cur = byId !== undefined ? byId : /^\d+$/.test(p) ? cur[Number(p)] : undefined;
    } else cur = cur[p];
  }
  return cur;
}

/** Does the printed text show `v` rounded the way we print it (percent 0-2 dp, seconds 1-2 dp, integer, thousands separators)? */
function printedMatches(text, v) {
  const m = /-?\d[\d,]*(?:\.\d+)?/.exec(text);
  if (!m) return false;
  const shown = Number(m[0].replace(/,/g, ""));
  const dp = (m[0].split(".")[1] || "").length;
  const tol = 0.5 * 10 ** -dp + 1e-9;
  return [v, v * 100, v / 1000, v / 1000 * 1].some((c) => Math.abs(c - shown) <= tol + 1e-9);
}

const problems = [];
const seenByReport = {};
let checked = 0;

for (const page of PAGES) {
  let html;
  try {
    const res = await fetch(BASE + page);
    if (!res.ok) { console.error(`check:proof: ${BASE + page} answered ${res.status}`); process.exit(2); }
    html = await res.text();
  } catch (e) { console.error(`check:proof: cannot reach ${BASE + page} (${e.cause?.code || e.message}). Start the site first, or set BASE_URL.`); process.exit(2); }

  html = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<title>[\s\S]*?<\/title>/g, "");
  const els = proofElements(html);

  for (const el of els) {
    checked++;
    const [file, ...rest] = el.key.split(".");
    seenByReport[`${page}|${file}`] = true;
    if (!(file in FILES)) { problems.push(`${page}: ${el.key}: unknown report "${file}"`); continue; }
    const rep = reports[file];
    if (!rep) { problems.push(`${page}: ${el.key} is shown but ${FILES[file]} is missing or not final`); continue; }
    const val = resolve(rep, rest);
    if (val === undefined || typeof val === "object") { problems.push(`${page}: ${el.key} does not resolve to a value in ${FILES[file]}`); continue; }
    if (el.raw === null || String(val) !== el.raw) { problems.push(`${page}: ${el.key} raw "${el.raw}" differs from the file (${val})`); continue; }
    if (typeof val === "number" && !printedMatches(el.text, val)) problems.push(`${page}: ${el.key} prints "${el.text}" but the file says ${val}`);
  }

  // percentages outside any proof element
  let rest = html, off = 0;
  for (const el of els.slice().sort((a, b) => b.start - a.start)) rest = rest.slice(0, el.start) + " " + rest.slice(el.end);
  const visible = decode(rest.replace(/<svg[\s\S]*?<\/svg>/g, (s) => s.replace(/<(?!\/?text|\/?tspan)[^>]+>/g, "")));
  for (const m of visible.matchAll(/(\d+(?:\.\d+)?)\s?%/g)) {
    if (!ALLOWED_PCT.has(m[1])) problems.push(`${page}: "${m[0]}" is printed outside a data-proof element (context: "${visible.slice(Math.max(0, m.index - 40), m.index + 12)}")`);
  }
}

for (const [file, rep] of Object.entries(reports)) {
  if (rep && !seenByReport[`/proof|${file}`]) problems.push(`/proof never shows ${FILES[file]}, which is final`);
}

const pending = Object.entries(reports).filter(([, r]) => !r).map(([k]) => FILES[k]);
if (problems.length) {
  console.error(`check:proof FAILED (${problems.length})`);
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log(`check:proof ok: ${checked} numbers on ${PAGES.join(" and ")} match their report files.${pending.length ? ` Pending (shown as pending, no figures): ${pending.join(", ")}.` : ""}`);
