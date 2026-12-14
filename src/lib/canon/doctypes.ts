import type { DocType } from "@/lib/core/types";

export type DocTypeInfo = { code: DocType; name: string; formats: string[]; role: string };

/** CANON §3. `role` says how the Examiner uses the document. */
export const DOC_TYPE_INFO: Record<DocType, DocTypeInfo> = {
  PO: { code: "PO", name: "Purchase order", formats: ["email", "pdf"], role: "commercial authority when no LC" },
  PI: { code: "PI", name: "Proforma invoice", formats: ["pdf"], role: "price reference" },
  CI: { code: "CI", name: "Commercial invoice", formats: ["pdf", "xlsx"], role: "compared" },
  PL: { code: "PL", name: "Packing list", formats: ["xlsx"], role: "authority for packed qty, cartons, weights" },
  SI: { code: "SI", name: "Shipping instructions", formats: ["pdf", "email"], role: "compared" },
  GSTINV: { code: "GSTINV", name: "GST tax invoice", formats: ["pdf"], role: "invoice no. must equal CI (SB005)" },
  SUPINV: { code: "SUPINV", name: "Supplier invoice", formats: ["image", "pdf"], role: "supplier GSTIN, invoice no., GST rate" },
  LC: { code: "LC", name: "Letter of credit", formats: ["pdf", "text"], role: "top authority when present (UCP 600)" },
  BKG: { code: "BKG", name: "Booking confirmation", formats: ["pdf", "email"], role: "vessel, cut-offs" },
  CHK: { code: "CHK", name: "CHA checklist", formats: ["pdf"], role: "must equal the truth record" },
  BL: { code: "BL", name: "Draft bill of lading", formats: ["pdf"], role: "compared (stretch)" },
  COO: { code: "COO", name: "Certificate of origin data", formats: ["pdf"], role: "generated" },
  INS: { code: "INS", name: "Insurance certificate", formats: ["pdf"], role: "read only (stretch)" },
  EMAIL: { code: "EMAIL", name: "Email", formats: ["email"], role: "body treated as a document" },
  OTHER: { code: "OTHER", name: "Other", formats: ["any"], role: "stored and searchable, not checked" },
};

export const docTypeName = (t: DocType): string => DOC_TYPE_INFO[t].name;

/** Types the Examiner compares (everything except stored-only ones). */
export const CHECKED_DOC_TYPES: DocType[] = ["PO", "PI", "CI", "PL", "SI", "GSTINV", "SUPINV", "LC", "BKG", "CHK", "BL"];
