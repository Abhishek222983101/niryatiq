"use client";

import { useEffect, useState } from "react";
import { FileText, Database } from "lucide-react";
import { VERDICT_TEXT, verdictTone } from "@/components/app/Verdict";
import { cn } from "@/lib/utils";
import type { Verdict } from "@/lib/ui/types";
import { Card, CenterHeading, FactRow, Flow, StoryFrame, useBeats } from "./StoryFrame";

/**
 * Section 5, "confirm before you commit", told on four real SHP-118 facts. Each step: the value is lifted off the paper
 * (left), the value we hold comes from the record (right), they meet at a gate in the middle and the verdict draws itself.
 * The row underneath fills in as each verdict is reached: there are only these four words.
 */
type Fact = { id: string; tab: string; doc: string; field: string; paper: string; record: string; source: string; v: Verdict; why: string };
const FACTS: Fact[] = [
  { id: "buyer", tab: "Buyer", doc: "Commercial invoice", field: "Consignee", paper: "Thames Street Apparel Ltd", record: "Thames Street Apparel Ltd", source: "buyer master", v: "match", why: "Same name, letter for letter." },
  { id: "port", tab: "Port", doc: "Shipping instruction", field: "Port of loading", paper: "Tuticorin", record: "INTUT", source: "port code list", v: "close", why: "Same port, written two ways. You see both." },
  { id: "weight", tab: "Gross weight", doc: "Commercial invoice", field: "Gross weight", paper: "1,480 kg", record: "1,840 kg", source: "packing list, cell H14", v: "mismatch", why: "Two digits swapped. Nothing goes out until you pick one." },
  { id: "ad", tab: "AD code", doc: "Commercial invoice", field: "AD code", paper: "not printed", record: "05100041234567", source: "exporter master", v: "unavailable", why: "Not on this paper. We say so; we do not guess." },
];
const STEPS = FACTS.map((f) => ({ id: f.id, tab: f.tab, ms: 4400 }));
const MEANING: Record<Verdict, string> = {
  match: "The paper and the record say the same thing.",
  close: "The same thing written another way. Shown, not hidden.",
  mismatch: "They differ. It blocks until you decide.",
  unavailable: "The paper does not say. Never filled in by a guess.",
};

export function ConfirmSection() {
  const [seen, setSeen] = useState(0);
  return (
    <div>
      <CenterHeading eyebrow="Before anything goes out" title="Confirm before you commit."
        lead="Your bank shows the payee's name before you pay. NiryatIQ shows every value next to the record, and where each came from." />
      <StoryFrame steps={STEPS} label="paper against record" testid="confirm">
        {(step) => <Compare key={step} f={FACTS[step]} onDone={() => setSeen((s) => Math.max(s, step + 1))} />}
      </StoryFrame>
      <FactRow testid="confirm-rows" active={Math.max(0, seen - 1)} items={FACTS.map((f, i) => ({
        title: VERDICT_TEXT[f.v],
        text: MEANING[f.v],
        state: i < seen ? "resolved" : "pending",
        tag: <span className={cn("font-mono text-[12px] transition-opacity", i < seen ? cn("opacity-100", verdictTone[f.v].text) : "text-muted-ink")}>{f.tab.toLowerCase()}</span>,
      }))} />
    </div>
  );
}

function Compare({ f, onDone }: { f: Fact; onDone: () => void }) {
  const n = useBeats([350, 1100, 1900, 2500]);
  useEffect(() => { if (n >= 4) onDone(); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const lifted = n >= 1, meet = n >= 2, judged = n >= 3;
  const tone = verdictTone[f.v];
  return (
    <Flow back cards={[
      <Card key="a" title={`on the paper · ${f.doc.toLowerCase()}`} caption={<>Read off the page, with the line it came from.</>}>
        <PaperDoc f={f} lifted={lifted} />
      </Card>,
      <Card key="b" title="compare" tone={judged ? (f.v === "mismatch" ? "risk" : f.v === "match" ? "good" : "brand") : "brand"} caption={judged ? f.why : "Two values meet. A rule decides, not a model."}>
        <Gate f={f} meet={meet} judged={judged} />
        <p className={cn("mt-2 text-center text-[18px] font-medium transition-opacity duration-300", tone.text, judged ? "opacity-100" : "opacity-0")} data-testid={`confirm-verdict-${f.id}`}>{VERDICT_TEXT[f.v]}</p>
      </Card>,
      <Card key="c" title={`in the record · ${f.source}`} caption="What we hold, and which source it came from.">
        <div className={cn("rounded-[8px] border bg-surface-2/50 p-3 transition-[border-color,opacity,transform] duration-500", lifted ? "translate-y-0 border-hairline-strong opacity-100" : "translate-y-1 border-transparent opacity-0")}>
          <p className="flex items-center gap-1.5 font-mono text-[11.5px] text-muted-ink"><Database className="size-3.5" aria-hidden /> {f.field.toLowerCase()}</p>
          <p className="mt-2 break-words font-mono text-[15px] font-semibold">{f.record}</p>
          <p className="mt-2 text-[12.5px] text-muted-ink">source: {f.source}</p>
        </div>
      </Card>,
    ]} />
  );
}

/** A drawn page: grey lines, one labelled line, a scan band that stops on it, and the value lifted into a chip. */
function PaperDoc({ f, lifted }: { f: Fact; lifted: boolean }) {
  const missing = f.v === "unavailable";
  return (
    <div className="relative overflow-hidden rounded-[6px] border border-hairline-strong bg-surface px-3 pb-3 pt-2.5">
      <p className="flex items-center gap-1.5 font-mono text-[10.5px] text-ink/80"><FileText className="size-3" aria-hidden />{f.doc}</p>
      <div className="mt-2 grid gap-1.5" aria-hidden>
        {[78, 64, 88].map((w, i) => <span key={i} className="h-1.5 rounded-full bg-ink/10" style={{ width: `${w}%` }} />)}
      </div>
      <div className={cn("relative mt-2 rounded-[4px] px-1.5 py-1 transition-colors duration-300", lifted ? (missing ? "bg-v-unavailable-soft" : "bg-brand-soft ring-1 ring-inset ring-brand/60") : "")}>
        <p className="font-mono text-[10.5px] text-ink/80">{f.field}</p>
        <p className={cn("break-words font-mono text-[13.5px] font-semibold", missing && "font-normal italic text-muted-ink")}>{f.paper}</p>
      </div>
      <div className="mt-2 grid gap-1.5" aria-hidden>
        {[70, 52].map((w, i) => <span key={i} className="h-1.5 rounded-full bg-ink/10" style={{ width: `${w}%` }} />)}
      </div>
      <span aria-hidden className={cn("pointer-events-none absolute inset-x-0 h-9 border-y border-brand/40 bg-brand/10 transition-[top,opacity] duration-[700ms] ease-[var(--ease)]", lifted ? "top-[52px] opacity-0" : "top-0 opacity-100")} />
    </div>
  );
}

/** The gate: the paper value slides in from the left, the record value from the right; then the verdict mark is drawn. */
function Gate({ f, meet, judged }: { f: Fact; meet: boolean; judged: boolean }) {
  const short = (s: string) => (s.length > 12 ? `${s.slice(0, 11)}…` : s);
  return (
    <svg viewBox="0 0 240 110" className="h-[118px] w-full" role="img" aria-label={`${f.paper} compared with ${f.record}: ${VERDICT_TEXT[f.v]}`}>
      <path d="M8 55h224" className="stroke-ink/15" strokeWidth="1.5" strokeDasharray="3 5" />
      <g style={{ transform: meet ? "translateX(0)" : "translateX(-70px)", opacity: meet ? 1 : 0, transition: "transform 650ms var(--ease), opacity 400ms" }}>
        <rect x="4" y="18" width="86" height="24" rx="12" className="fill-surface stroke-ink/50" strokeWidth="1.2" />
        <text x="47" y="34" textAnchor="middle" className="fill-ink font-mono text-[10.5px]">{short(f.paper)}</text>
        <text x="47" y="12" textAnchor="middle" className="fill-muted-ink font-mono text-[9px]">paper</text>
      </g>
      <g style={{ transform: meet ? "translateX(0)" : "translateX(70px)", opacity: meet ? 1 : 0, transition: "transform 650ms var(--ease), opacity 400ms" }}>
        <rect x="150" y="68" width="86" height="24" rx="12" className="fill-surface stroke-ink/50" strokeWidth="1.2" />
        <text x="193" y="84" textAnchor="middle" className="fill-ink font-mono text-[10.5px]">{short(f.record)}</text>
        <text x="193" y="104" textAnchor="middle" className="fill-muted-ink font-mono text-[9px]">record</text>
      </g>
      <circle cx="120" cy="55" r="22" className={cn("transition-colors duration-300", judged ? "fill-surface" : "fill-surface-2")} />
      <circle cx="120" cy="55" r="22" className={cn("fill-none transition-[stroke] duration-300", !judged && "stroke-ink/30")} style={judged ? { stroke: STROKE[f.v] } : undefined} strokeWidth="2" />
      {!judged && meet && <circle cx="120" cy="55" r="22" className="nq-ring fill-none stroke-brand/40" strokeWidth="1" />}
      {judged && <Mark v={f.v} />}
    </svg>
  );
}

const STROKE: Record<Verdict, string> = { match: "var(--v-match)", close: "var(--v-close)", mismatch: "var(--v-mismatch)", unavailable: "var(--v-unavailable)" };

function Mark({ v }: { v: Verdict }) {
  const cls = "nq-draw fill-none";
  const common = { strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, stroke: STROKE[v] };
  if (v === "match") return <path d="M109 56l8 8 15-17" className={cls} {...common} style={{ ["--len" as string]: 36 }} />;
  if (v === "close") return <path d="M108 52c4-5 8-5 12 0s8 5 12 0M108 61c4-5 8-5 12 0s8 5 12 0" className={cls} {...common} style={{ ["--len" as string]: 60 }} />;
  if (v === "mismatch") return <path d="M111 46l18 18M129 46l-18 18" className={cls} {...common} style={{ ["--len" as string]: 52 }} />;
  return <path d="M113 49c0-5 4-8 8-8s7 3 7 7c0 5-7 6-7 11M121 67v0.5" className={cls} {...common} style={{ ["--len" as string]: 44 }} />;
}
