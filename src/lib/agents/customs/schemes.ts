/** SPEC §7.2. Chapters 61-63 claim RoSCTL (+ drawback when listed); other chapters claim RoDTEP (+ drawback). RCMC is never asked for (DGFT TN 19/2024-25). MEIS is not offered. */
import { rateFor, type RateRow, type Scheme } from "./rates";

export const isApparelChapter = (hs8: string): boolean => /^6[123]/.test(hs8);
export const primarySchemeFor = (hs8: string): Scheme => (isApparelChapter(hs8) ? "ROSCTL" : "RODTEP");

export type SchemeClaim = { scheme: Scheme; hs8: string; rate: RateRow | null };

/** The schemes a line would claim: the chapter's primary scheme plus drawback when the schedule lists the code. */
export function claimsForLine(hs8: string): SchemeClaim[] {
  const out: SchemeClaim[] = [{ scheme: primarySchemeFor(hs8), hs8, rate: rateFor(primarySchemeFor(hs8), hs8) }];
  const dbk = rateFor("DBK", hs8);
  if (dbk) out.push({ scheme: "DBK", hs8, rate: dbk });
  return out;
}

export type SchemeMismatch = { hs8: string; claimed: Scheme; expected: Scheme };
/** SCH-002: apparel claiming RoDTEP, or a non-apparel line claiming RoSCTL. `claimed` is the shipment's `comp.schemes`. */
export function schemeMismatches(hs8s: string[], claimed: string[]): SchemeMismatch[] {
  const out: SchemeMismatch[] = [];
  const has = (s: Scheme) => claimed.map((c) => c.toUpperCase()).includes(s);
  for (const hs8 of new Set(hs8s)) {
    const expected = primarySchemeFor(hs8);
    if (expected === "ROSCTL" && has("RODTEP")) out.push({ hs8, claimed: "RODTEP", expected });
    if (expected === "RODTEP" && has("ROSCTL")) out.push({ hs8, claimed: "ROSCTL", expected });
  }
  return out;
}
