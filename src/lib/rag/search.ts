import MiniSearch from "minisearch";
import { chunks, rules, schemes, sourceById } from "../data";
import { normalise } from "../hs/search";

export type Passage = { id: string; source_id: string; text: string };

/** Every passage the assistant is allowed to quote: source excerpts, plus each rule's plain-English "why" and each scheme's claim step. */
export const PASSAGES: Passage[] = [
  ...chunks.map((c) => ({ id: c.id, source_id: c.source_id, text: c.text })),
  ...rules.map((r) => ({ id: `rule:${r.rule_id}`, source_id: r.source_id, text: `${r.then.title}. ${r.then.why}` })),
  ...schemes.map((s) => ({ id: `scheme:${s.scheme}`, source_id: s.source_id, text: `${s.long} (${s.name}). ${s.claim}${s.cap_note ? " " + s.cap_note : ""}${s.excludes.length ? ` Cannot be combined with ${s.excludes.join(", ")}.` : ""}` })),
];

const index = new MiniSearch<Passage>({
  fields: ["text"],
  storeFields: ["id"],
  searchOptions: { fuzzy: 0.15, prefix: true, combineWith: "OR", boost: { text: 1 } },
  tokenize: (t) => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1),
});
index.addAll(PASSAGES);

const STOP = new Set("a an the and or of to in on for is are was were be been being do does did can could should would will may might i me my we our you your it its this that these those what which who whom how why when where there here with from by at as about into than then so if not no yes still just also any some more most much many very next last".split(" "));

export function searchPassages(question: string, limit = 5): Passage[] {
  const q = normalise(question).split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).join(" ");
  if (!q) return [];
  return index.search(q).slice(0, limit).map((r) => PASSAGES.find((p) => p.id === r.id)!);
}

export function sourceLabel(source_id: string) {
  const s = sourceById(source_id);
  return { title: s?.title ?? source_id, url: s?.url ?? null, label: s?.ref ?? s?.issuer.split(/[,(]/)[0].trim() ?? source_id, issuer: s?.issuer ?? "" };
}
