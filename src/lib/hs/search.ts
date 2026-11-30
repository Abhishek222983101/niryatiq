import MiniSearch from "minisearch";
import { hsLines } from "../data";
import type { HSLine } from "../schema";

/** Everyday and Hinglish words exporters use, mapped to tariff vocabulary. */
const SYNONYMS: Record<string, string> = {
  tee: "tshirt",
  tees: "tshirt",
  "t-shirt": "tshirt",
  "t-shirts": "tshirt",
  tshirts: "tshirt",
  sooti: "cotton",
  suti: "cotton",
  kapas: "cotton",
  ganji: "vest",
  baniyan: "banian",
  lohe: "steel",
  loha: "steel",
  fasteners: "bolt",
  fastener: "bolt",
  bolts: "bolt",
  nuts: "nut",
  screws: "screw",
  washers: "washer",
  rivets: "rivet",
  hoodies: "hoodie",
  sweatshirts: "sweatshirt",
  polyester: "polyester man-made",
  synthetic: "synthetic man-made",
  knit: "knitted",
  hosiery: "hosiery knitted",
};

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => SYNONYMS[w] ?? w)
    .join(" ");
}

const index = new MiniSearch<HSLine & { id: string }>({
  fields: ["description", "heading_text", "keywords"],
  storeFields: ["hs8"],
  searchOptions: { boost: { keywords: 2.5, description: 1.5 }, fuzzy: 0.15, prefix: true, combineWith: "OR" },
});
index.addAll(hsLines.map((l) => ({ ...l, id: l.hs8 })));

export type Hit = { line: HSLine; score: number };

export function searchHs(text: string, limit = 8): Hit[] {
  const q = normalise(text);
  if (!q) return [];
  return index
    .search(q)
    .slice(0, limit)
    .map((r) => ({ line: hsLines.find((l) => l.hs8 === r.id)!, score: r.score }));
}
