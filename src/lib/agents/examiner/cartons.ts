/** Carton-row sums from a parsed packing list (what the sheet's own rows add up to). Returns null when the sheet has no carton table. */
import { add, dec, toString, tryDec, type Dec } from "@/lib/core/decimal";
import type { DocText } from "@/lib/agents/reader/types";
import type { CartonSums } from "./types";

type Sheet = { header?: { roles: Record<string, string> } | null; rows?: Array<{ cells: Record<string, string> }>; cartonRows?: Array<{ cartons: number }> };

export function cartonSums(text: DocText): CartonSums | null {
  const pl = (text.derived as { packingList?: Sheet | null }).packingList;
  if (!pl?.header || !pl.rows?.length) return null;
  const col = (role: string): string | undefined => pl.header!.roles[role];
  const sumOf = (role: string): string | null => {
    const c = col(role);
    if (!c) return null;
    let s: Dec = dec(0), n = 0;
    for (const r of pl.rows!) { const d = tryDec((r.cells[c] ?? "").replace(/[^\d.\-]/g, "")); if (d) { s = add(s, d); n++; } }
    return n ? toString(s) : null;
  };
  return { rows: pl.rows.length, qty: sumOf("qty"), net: sumOf("net"), gross: sumOf("gross"), cartons: pl.cartonRows?.reduce((a, r) => a + r.cartons, 0) ?? null };
}
