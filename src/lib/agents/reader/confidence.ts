/** SPEC §5.4: confidence = base(reader) × grounding × agreement. Below 0.6 the matrix shows the cell amber even if values agree. */
import type { DocText, Token } from "./types";

export type ReaderKind = "text" | "email" | "ocr" | "vision";
export const AMBER_BELOW = 0.6;

export function baseConfidence(reader: ReaderKind, text: DocText, cited: Token[] = []): number {
  switch (reader) {
    case "text": return 0.98;
    case "email": return 0.95;
    case "vision": return 0.85;
    case "ocr": {
      const confs = cited.filter((t) => t.conf !== undefined).map((t) => t.conf!);
      const mean = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : text.quality.ocrMeanConf ?? 70;
      return Math.max(0, Math.min(1, mean / 100));
    }
  }
}
export const groundingFactor = (g: { grounded: boolean; regrounded: boolean }): number => (g.grounded ? (g.regrounded ? 0.8 : 1) : 0.4);
export const agreementFactor = (agrees: boolean | null): number => (agrees === false ? 0.7 : 1);
export const score = (base: number, grounding: number, agreement: number): number => Math.round(base * grounding * agreement * 1000) / 1000;
export const readerFor = (text: DocText): ReaderKind => (text.format === "image" ? "ocr" : text.format === "email" ? "email" : "text");
