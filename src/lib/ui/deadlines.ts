export const DEADLINE_NAMES: Record<string, string> = {
  si_cutoff: "SI cut-off", lc_latest_shipment: "LC latest shipment", lc_presentation: "LC presentation", supplier_90d: "Supplier 90-day clock",
  rodtep_end: "RoDTEP ends", realisation: "Export proceeds due",
  "DLN-001": "SI cut-off", "DLN-002": "LC presentation", "DLN-003": "Export proceeds due",
};
export const deadlineName = (code: string, label?: string) => label ?? DEADLINE_NAMES[code] ?? code.replace(/_/g, " ");
