import type { GenKind } from "@/lib/core/types";
import type { FactView } from "@/lib/platform/factview";
import type { PackData } from "../data";

export type TemplateDef = {
  kind: GenKind;
  fileName: (ref: string) => string;
  mime: string;
  /** whether this document is produced for the shipment at all (BOE_DRAFT: LC only) */
  applies: (view: FactView) => boolean;
  /** facts that must exist before the gate lets this document be generated */
  required: (view: FactView) => string[];
  /** every fact this document prints; check:pack asserts each value appears in the rendered file */
  factKeys: (d: PackData) => string[];
  render: (d: PackData) => Promise<Buffer>;
};
export const PDF = "application/pdf";
export const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
