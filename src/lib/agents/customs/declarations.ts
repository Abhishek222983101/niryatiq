/** SPEC §7.3: what the shipping bill needs for the claimed schemes. Goes into CHA_SHEET + SCHEME_DECL and the Exchange package. Codes without a source stay verified:false (Q-F06). */
export type Declaration = { code: string | null; text: string; level: "header" | "invoice" | "item"; lineIndex?: number; scheme?: string; verified: boolean; source: string };
export type DeclLine = { index: number; hs8: string; description?: string };
export type DeclInput = { lines: DeclLine[]; schemes: string[]; igstMode: "LUT" | "IGST_PAID" | null; lutRef?: string | null; supplier?: { name?: string; gstin?: string; address?: string; state?: string } | null; merchant?: boolean };

export function buildDeclarations(i: DeclInput): Declaration[] {
  const out: Declaration[] = [];
  const has = (s: string) => i.schemes.map((x) => x.toUpperCase()).includes(s);
  for (const l of i.lines) {
    if (has("RODTEP")) {
      out.push({ code: "RODTEPY", text: "RoDTEP claimed on this item (scheme code RODTEPY).", level: "item", lineIndex: l.index, scheme: "RODTEP", verified: true, source: "Bangalore Customs PN 01/2021" });
    }
    if (has("ROSCTL")) {
      out.push({ code: null, text: "RoSCTL claimed on this item. The claim and declaration codes are to be confirmed with the CHA.", level: "item", lineIndex: l.index, scheme: "ROSCTL", verified: false, source: "open question Q-F06" });
    }
    if (has("DBK")) {
      out.push({ code: null, text: "Drawback claimed on this item. Use the drawback schedule serial number for the HS code (to be confirmed with the CHA).", level: "item", lineIndex: l.index, scheme: "DBK", verified: false, source: "open question Q-F06" });
    }
  }
  if (has("RODTEP")) out.push({ code: "RD001", text: "RoDTEP declaration (RD001). The claim cannot be changed after the export general manifest (EGM).", level: "invoice", scheme: "RODTEP", verified: true, source: "Bangalore Customs PN 01/2021" });
  if (i.igstMode === "LUT") out.push({ code: null, text: `Exported under Letter of Undertaking${i.lutRef ? ` (${i.lutRef})` : ""}, without payment of IGST.`, level: "invoice", verified: true, source: "CGST Act s.16 (zero-rated supply)" });
  if (i.igstMode === "IGST_PAID") out.push({ code: null, text: "Exported on payment of IGST. The IGST refund is paid against the shipping bill, so the GST invoice number must equal the commercial invoice number.", level: "invoice", verified: true, source: "ICEGATE error SB005 (07-FINALE/08-SOURCES)" });
  if (i.merchant && i.supplier) {
    for (const l of i.lines) out.push({ code: null, text: `Manufacturer: ${i.supplier.name ?? "?"}, GSTIN ${i.supplier.gstin ?? "missing"}, ${i.supplier.address ?? ""} ${i.supplier.state ?? ""}`.trim(), level: "item", lineIndex: l.index, verified: true, source: "merchant export: manufacturer details per item" });
  }
  return out;
}
