"use client";
import { cn } from "@/lib/utils";
import { VERDICT_LABEL } from "@/lib/core/types";
import type { Verdict } from "@/lib/ui/types";

export const VERDICT_TEXT: Record<Verdict, string> = VERDICT_LABEL;
export const verdictTone: Record<Verdict, { text: string; soft: string; ring: string }> = {
  match: { text: "text-v-match", soft: "", ring: "ring-v-match/30" },
  close: { text: "text-v-close", soft: "bg-v-close-soft", ring: "ring-v-close/40" },
  mismatch: { text: "text-v-mismatch", soft: "bg-v-mismatch-soft", ring: "ring-v-mismatch/40" },
  unavailable: { text: "text-v-unavailable", soft: "bg-v-unavailable-soft", ring: "ring-hairline-strong" },
};

/** The four verdict glyphs: ● match, ◐ close, ✕ no match, ○ unavailable. Colour is never the only signal (DESIGN-SYSTEM §1.3). */
export function VerdictGlyph({ v, size = 12, className }: { v: Verdict; size?: number; className?: string }) {
  const c = cn("shrink-0", verdictTone[v].text, className);
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden className={c}>
      {v === "match" && <circle cx="6" cy="6" r="4.4" fill="currentColor" />}
      {v === "close" && (<><circle cx="6" cy="6" r="4.4" stroke="currentColor" strokeWidth="1.4" /><path d="M6 1.6a4.4 4.4 0 0 1 0 8.8z" fill="currentColor" /></>)}
      {v === "mismatch" && <path d="M2.6 2.6l6.8 6.8M9.4 2.6L2.6 9.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
      {v === "unavailable" && <circle cx="6" cy="6" r="4.2" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2 2" />}
    </svg>
  );
}

export function VerdictLabel({ v, className, plain }: { v: Verdict; className?: string; plain?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", !plain && verdictTone[v].text, className)}>
      <VerdictGlyph v={v} />
      <span>{VERDICT_TEXT[v]}</span>
    </span>
  );
}

export function VerdictLegend({ className }: { className?: string }) {
  return (
    <ul aria-label="Verdict key" data-testid="verdict-legend" className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]", className)}>
      {(["match", "close", "mismatch", "unavailable"] as Verdict[]).map((v) => (
        <li key={v} className="inline-flex items-center gap-1.5 text-muted-ink"><VerdictGlyph v={v} />{VERDICT_TEXT[v]}</li>
      ))}
    </ul>
  );
}
