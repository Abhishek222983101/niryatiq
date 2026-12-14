"use client";

import Link from "next/link";
import { GlowingEffect } from "@/components/ui/glowing-effect";
import { BorderBeam } from "@/components/ui/border-beam";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Copy, Pause, Play } from "lucide-react";
import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/ui/live";
import { cn } from "@/lib/utils";
import { useInView } from "./stepper";

/**
 * Section 13. The ask, then the product doing it: a terminal on a halftone backdrop plays one API session on SHP-118
 * (paths from /openapi.json; outputs are the demo shipment's values). A switch picks the step; it plays on its own while
 * on screen, pauses on request, and shows the whole step still under reduced motion.
 */
type Line = { t: "cmd" | "out" | "ok" | "warn"; s: string };
const STEPS: { id: string; label: string; lines: Line[] }[] = [
  { id: "drop", label: "drop", lines: [
    { t: "cmd", s: "curl -X POST $NIRYATIQ/api/v1/documents -F file=@03-pl.xlsx" },
    { t: "out", s: "typed as packing list · every value kept with its cell" },
    { t: "ok", s: "filed to SHP-118 by PO number TSA-PO-7781" },
  ] },
  { id: "check", label: "check", lines: [
    { t: "cmd", s: "curl $NIRYATIQ/api/v1/shipments/SHP-118/findings" },
    { t: "out", s: "8 papers compared against one truth record" },
    { t: "warn", s: "No-Go · 5 blockers: QTY-001 WGT-002 HSC-001 PRC-001 DOC-002" },
  ] },
  { id: "fix", label: "fix", lines: [
    { t: "cmd", s: "curl -X POST $NIRYATIQ/api/v1/findings/WGT-002/decision -d '{\"accept\":\"1840 kg\"}'" },
    { t: "out", s: "invoice 1,480 kg → packing list 1,840 kg, reason kept" },
    { t: "ok", s: "decided · re-checked · 4 blockers left" },
  ] },
  { id: "pack", label: "pack", lines: [
    { t: "cmd", s: "curl -X POST $NIRYATIQ/api/v1/shipments/SHP-118/pack" },
    { t: "out", s: "10 documents written from one record" },
    { t: "ok", s: "0 differences · ready to hand to the CHA" },
  ] },
];
const SHIPMENTS = [
  ["SHP-118", "Thames Street Apparel", "sea · UK"],
  ["SHP-119", "Rheinwerk Systeme", "sea · Germany"],
  ["SHP-120", "Hanami Trading", "air · Japan"],
] as const;

export function FinalCta() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, 0.3);
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [shown, setShown] = useState(0);
  const lines = STEPS[step].lines;
  const visible = reduced ? lines.length : shown;

  useEffect(() => {
    if (reduced || paused || !inView) return;
    const t = setTimeout(() => {
      if (shown < lines.length) setShown(shown + 1);
      else { setShown(0); setStep((s) => (s + 1) % STEPS.length); }
    }, shown === 0 ? 350 : shown < lines.length ? 650 : 2400);
    return () => clearTimeout(t);
  }, [shown, lines.length, paused, inView, reduced]);

  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const cmd = lines.find((l) => l.t === "cmd")?.s ?? "";
    try { await navigator.clipboard.writeText(cmd.replaceAll("$NIRYATIQ", window.location.origin)); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* clipboard blocked: the command stays on screen to select */ }
  };
  const pick = (i: number) => { setStep(i); setShown(STEPS[i].lines.length); setPaused(true); };

  return (
    <div data-testid="final-cta" className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
      <div>
        <h2 className="h-lg max-w-[13ch] text-balance">Is your next shipment ready?</h2>
        <p className="lead mt-5 max-w-[42ch]">Open a demo shipment, or drop your own papers and watch them get read. It is the same API XportPRO calls.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/app?tour=1" className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-[8px] bg-brand px-6 text-[15px] font-medium text-brand-ink transition-colors hover:bg-brand-hover">Start the judge tour <ArrowRight className="size-4" aria-hidden /></Link>
          <Link href="/app?new=1" className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-[8px] border border-hairline-strong bg-surface px-6 text-[15px] font-medium transition-colors hover:border-ink/50">Drop your own documents</Link>
        </div>
        <ul className="mt-8 grid gap-2">
          {SHIPMENTS.map(([r, who, how]) => (
            <li key={r}>
              <Link href={`/app/s/${r}`} className="group relative flex items-center justify-between gap-3 rounded-[10px] border border-hairline bg-surface px-4 py-3 transition-colors hover:border-ink/40">
                <GlowingEffect />
                <span className="flex flex-wrap items-baseline gap-x-3"><span className="font-mono text-[13px] text-signal">{r}</span><span className="text-[15px]">{who}</span><span className="text-[13px] text-muted-ink">{how}</span></span>
                <ArrowRight className="size-4 shrink-0 text-muted-ink transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div ref={ref} className="relative overflow-hidden rounded-[14px] border border-hairline bg-surface-2 p-4 sm:p-8 md:p-10" data-testid="cta-terminal">
        <div aria-hidden className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: "radial-gradient(circle at center, color-mix(in oklab, var(--signal) 60%, transparent) 1.1px, transparent 1.7px)", backgroundSize: "9px 9px", maskImage: "radial-gradient(ellipse 80% 75% at 50% 50%, black 5%, transparent 78%)", WebkitMaskImage: "radial-gradient(ellipse 80% 75% at 50% 50%, black 5%, transparent 78%)" }} />
        <div className="relative rounded-[12px] bg-[#0d0f13] text-[#e9eaee] shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)]">
          <BorderBeam size={140} duration={9} />
          <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2">
            {["#ef7d6e", "#e2b25e", "#5cbf8c"].map((c) => <span key={c} aria-hidden className="size-2.5 rounded-full" style={{ background: c }} />)}
            <span className="ml-3 font-mono text-[11.5px] text-white/50">niryatiq · SHP-118</span>
            <button type="button" onClick={copy} data-testid="cta-copy" aria-label={copied ? "Copied" : "Copy this command"} className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-[6px] px-2.5 font-mono text-[11.5px] text-white/60 transition-colors hover:bg-white/10 hover:text-white">
              {copied ? <Check className="size-3.5 text-[#7fd6a6]" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}{copied ? "copied" : "copy"}
            </button>
          </div>
          <div className="min-h-[200px] px-5 py-5 font-mono text-[12.5px] leading-6 sm:text-[13px]" role="log" aria-live="polite" aria-label="API session">
            {lines.slice(0, visible).map((l, i) => (
              <motion.p key={`${step}-${i}`} initial={reduced ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                className={cn("break-all", l.t === "cmd" ? "text-white" : l.t === "ok" ? "text-[#7fd6a6]" : l.t === "warn" ? "text-[#f3a397]" : "pl-4 text-white/60")}>
                {l.t === "cmd" ? <><span className="text-white/45">$ </span>{l.s}</> : l.t === "ok" ? <>✓ {l.s}</> : l.t === "warn" ? <>✕ {l.s}</> : l.s}
              </motion.p>
            ))}
            {visible >= lines.length && <p aria-hidden><span className="text-white/45">$ </span><span className="nq-caret inline-block h-4 w-2 translate-y-0.5 bg-white/80" /></p>}
          </div>
          <div className="flex flex-wrap justify-center gap-2 px-4 pb-5">
            <div role="tablist" aria-label="API step" className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.04] p-1">
              {STEPS.map((s, i) => (
                <button key={s.id} type="button" role="tab" aria-selected={i === step} data-testid={`cta-step-${s.id}`} onClick={() => pick(i)}
                  className={cn("relative h-9 rounded-[7px] px-3.5 font-mono text-[12.5px] transition-colors", i === step ? "text-[#0d0f13]" : "text-white/65 hover:text-white")}>
                  {i === step && <motion.span layoutId="cta-thumb" className="absolute inset-0 rounded-[7px] bg-white" transition={{ type: "spring", bounce: 0.18, duration: 0.35 }} aria-hidden />}
                  <span className="relative">{s.label}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play the session" : "Pause the session"} className="grid size-11 place-items-center rounded-[10px] border border-white/10 bg-white/[0.04] text-white/70 hover:text-white">
              {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
