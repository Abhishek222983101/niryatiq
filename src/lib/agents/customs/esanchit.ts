/** e-Sanchit document codes (SPEC §7.4). No verified numeric codes exist in our sources (Q-F07), so `code` is null and every row is a suggestion for the CHA. */
import data from "../../../../data/esanchit.json";

export type EsanchitRow = { code: string | null; label: string; verified: boolean };
export const ESANCHIT = data.types as Record<string, EsanchitRow>;
export const esanchitFor = (docType: string): EsanchitRow => ESANCHIT[docType] ?? { code: null, label: docType, verified: false };
