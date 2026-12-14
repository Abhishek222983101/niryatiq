/* eslint-disable @typescript-eslint/no-explicit-any -- formatters receive heterogeneous fact values (string | number | boolean | string[]) */
/**
 * `Doc` = what ONE document prints. A template asks `d.p(key, format)`: that returns the text to draw AND records the
 * printed fact (raw text + normalised value via the SAME normaliser the Reader uses). The golden label is simply
 * `d.printed`, so labels cannot drift from what the document shows. A fact set to `null` by a mutation is not printed at all.
 */
import { normaliseFact } from "../../src/lib/canon/fields";

export type FactValue = string | number | boolean | string[] | null;
export type Facts = Record<string, FactValue>;
export type Printed = { key: string; raw: string; value: unknown; where?: { sheet: string; ref: string } };

export class Doc {
  readonly printed: Printed[] = [];
  constructor(readonly facts: Facts, readonly file: string) {}

  get<T = string>(key: string): T { const v = this.facts[key]; if (v === undefined) throw new Error(`${this.file}: fact ${key} is not defined`); return v as T; }
  /** is this fact printed on this document (present and not nulled by a mutation)? */
  has(key: string): boolean { const v = this.facts[key]; return v !== undefined && v !== null; }
  lineCount(): number { let n = 0; while (this.facts[`lines[${n}].qty`] !== undefined || this.facts[`lines[${n}].style_no`] !== undefined) n++; return n; }

  /** Print fact `key` with `fmt` (default String). Returns the printed text ("" when the fact is not printed here). */
  p(key: string, fmt?: (v: any) => string, where?: Printed["where"]): string {
    if (!this.has(key)) return "";
    const v = this.facts[key] as FactValue;
    const raw = fmt ? fmt(v) : Array.isArray(v) ? v.join(", ") : String(v);
    this.rec(key, raw, where);
    return raw;
  }
  /** Record a fact whose text was drawn as part of something else (e.g. the place inside "FOB Tuticorin"). */
  rec(key: string, raw: string, where?: Printed["where"]): void {
    const ccy = typeof this.facts["totals.currency"] === "string" ? (this.facts["totals.currency"] as string) : undefined;
    const n = normaliseFact(key, raw, { currency: ccy });
    if (!n.ok) throw new Error(`${this.file}: cannot normalise ${key} from printed text ${JSON.stringify(raw)}: ${n.reason}`);
    this.printed.push({ key, raw, value: n.value, ...(where ? { where } : {}) });
  }
}

/** Apply a document's mutations to the truth. */
export function applyMutations(truth: Facts, muts: Array<{ key: string; value: FactValue }>): Facts {
  const out: Facts = { ...truth };
  for (const m of muts) out[m.key] = m.value;
  return out;
}
