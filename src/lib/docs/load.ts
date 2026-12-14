import fs from "node:fs";
import path from "node:path";
import { slugify } from "./slug";
import type { Heading, NavDoc, SearchEntry } from "@/components/docs/DocsShell";

/**
 * Developer docs loader. T3 writes `src/content/docs/<slug>.md` with this frontmatter (see LANE-NOTES):
 *   ---
 *   title: Quickstart
 *   group: Start        # sidebar heading
 *   order: 1            # sort inside the group
 *   summary: One sentence for the index and search.
 *   ---
 * A slug in PLANNED with no file renders a "Coming soon" page, so links never 404 while T3 is writing.
 */
export type Doc = { slug: string; title: string; group: string; order: number; summary: string; body: string; headings: Heading[]; ready: boolean };

export const PLANNED: { slug: string; title: string; group: string; order: number; summary: string }[] = [
  { slug: "quickstart", title: "Quickstart", group: "Start", order: 1, summary: "Upload a document and read the findings in three requests." },
  { slug: "xportpro", title: "XportPRO in ten commands", group: "Start", order: 2, summary: "Copy, paste, run. How XportPRO plugs NiryatIQ into its own flow, one terminal command at a time." },
  { slug: "api", title: "API reference", group: "Reference", order: 2, summary: "Every endpoint, its request and its response." },
  { slug: "webhooks", title: "Webhooks", group: "Reference", order: 3, summary: "Events we send, and how to verify a delivery." },
  { slug: "panel", title: "Embeddable panel", group: "Integrate", order: 4, summary: "One script tag that puts the panel inside your own screens." },
  { slug: "mcp", title: "MCP tools", group: "Integrate", order: 5, summary: "Four read-only tools for agents." },
  { slug: "exchange", title: "Exchange package", group: "Integrate", order: 6, summary: "The structured handoff to the customs broker." },
  { slug: "errors", title: "Errors", group: "Reference", order: 7, summary: "Error codes and what to do about each." },
];

const DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "src/content/docs");

function parse(raw: string): { meta: Record<string, string>; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (!m) return { meta: {}, body: raw };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) { const i = line.indexOf(":"); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, ""); }
  return { meta, body: raw.slice(m[0].length) };
}
export function headingsOf(body: string): Heading[] {
  const out: Heading[] = []; let fence = false;
  for (const l of body.split("\n")) {
    if (l.startsWith("```")) { fence = !fence; continue; }
    if (fence) continue;
    const h = /^(##|###)\s+(.+?)\s*$/.exec(l);
    if (h) out.push({ depth: h[1].length as 2 | 3, text: h[2].replace(/[`*]/g, ""), id: slugify(h[2].replace(/[`*]/g, "")) });
  }
  return out;
}

export function loadDocs(): Doc[] {
  const found = new Map<string, Doc>();
  let files: string[] = [];
  try { files = fs.readdirSync(DIR).filter((f) => f.endsWith(".md")); } catch { files = []; }
  for (const f of files) {
    const slug = f.replace(/\.md$/, "");
    const { meta, body } = parse(fs.readFileSync(path.join(DIR, f), "utf8"));
    const plan = PLANNED.find((p) => p.slug === slug);
    found.set(slug, { slug, title: meta.title || plan?.title || slug, group: meta.group || plan?.group || "Guides", order: Number(meta.order) || plan?.order || 99, summary: meta.summary || plan?.summary || "", body, headings: headingsOf(body), ready: true });
  }
  for (const p of PLANNED) if (!found.has(p.slug)) found.set(p.slug, { ...p, body: "", headings: [], ready: false });
  return [...found.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export const toNav = (d: Doc): NavDoc => ({ slug: d.slug, href: `/docs/${d.slug}`, title: d.title, group: d.group });
export function groupsOf(docs: Doc[]): string[] { return [...new Set(docs.map((d) => d.group))]; }
export function searchIndex(docs: Doc[]): SearchEntry[] {
  return docs.filter((d) => d.ready).map((d) => ({ slug: d.slug, href: `/docs/${d.slug}`, title: d.title, group: d.group, headings: d.headings.map((h) => h.text), text: d.body.replace(/```[\s\S]*?```/g, " ").replace(/[#*`>|_-]/g, " ").slice(0, 4000) }));
}
