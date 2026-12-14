import type { GenKind } from "@/lib/core/types";
import type { TemplateDef } from "./types";
import { CI } from "./CI";
import { PL_PDF, PL_XLSX } from "./PL";
import { SI } from "./SI";
import { CHA_SHEET } from "./CHA_SHEET";
import { GST_ENDORSE } from "./GST_ENDORSE";
import { COO_DATA } from "./COO_DATA";
import { SHIP_ADVICE } from "./SHIP_ADVICE";
import { BOE_DRAFT } from "./BOE_DRAFT";
import { SCHEME_DECL } from "./SCHEME_DECL";

/** Pack order = the order of the pack page. EXCHANGE_ZIP is built by exchange.ts, not here. */
export const TEMPLATES: Array<TemplateDef> = [CI, PL_PDF, PL_XLSX, SI, CHA_SHEET, GST_ENDORSE, SCHEME_DECL, COO_DATA, SHIP_ADVICE, BOE_DRAFT];
export const TEMPLATE_BY_KIND = new Map<GenKind, TemplateDef>(TEMPLATES.map((t) => [t.kind, t]));
export type { TemplateDef };
