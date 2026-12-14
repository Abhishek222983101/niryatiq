"use client";

/* One shipment, start to finish: the papers that arrive (left), what NiryatIQ does with them (middle), what comes out
   (right). Curved wires carry the work across; a live wire's dashes travel. Four steps, driven from outside (scroll).
   The values are SHP-118's: the same five blockers the live desk shows. */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Camera, Check, FileSpreadsheet, FileText, Mail, Phone, X } from "lucide-react";
import { Mark } from "@/components/site/Mark";
import { cn } from "@/lib/utils";

export type FlowStep = 0 | 1 | 2 | 3;
const EASE = [0.22, 1, 0.36, 1] as const;

const INPUTS = [
  { icon: Mail, k: "Buyer email", v: "PO in the body", s: "Email" },
  { icon: FileText, k: "Invoice", v: "02-ci.pdf", s: "Invoice" },
  { icon: FileSpreadsheet, k: "Packing list", v: "03-pl.xlsx", s: "Packing list" },
  { icon: Camera, k: "Supplier bill", v: "phone photo", s: "Photo" },
];

/** Each output lights at its own step, so the right column fills as the story moves. */
const OUTPUTS = [
  { k: "Truth record", v: "34 facts, each with its spot", tag: "proposed", tone: "info", at: 0 },
  { k: "Findings", v: "5 blockers, each with a reason", tag: "No-Go", tone: "risk", at: 1 },
  { k: "Your decision", v: "accepted, undo kept", tag: "verified", tone: "good", at: 2 },
  { k: "Pack and CHA package", v: "CI, PL, SI and one JSON", tag: "sent", tone: "good", at: 3 },
] as const;

const FACTS = [
  ["buyer.name", "Thames Street Apparel", "email"],
  ["totals.qty", "5,000 pcs", "CI p1"],
  ["totals.gross_kg", "1,840 kg", "PL H14"],
  ["line 1 · hs_code", "6109.10", "CI p1"],
] as const;

const RULES = [
  { id: "QTY-001", t: "Quantity: PL 4,800, the rest 5,000", bad: true },
  { id: "WGT-002", t: "Gross weight: CI 1,480 kg, PL 1,840 kg", bad: true },
  { id: "HSC-001", t: "HS code: PL prints 6109.90", bad: true },
  { id: "PTY-001", t: "Buyer: same on all four", bad: false },
  { id: "SHP-001", t: "Port of loading: same on all four", bad: false },
] as const;

const LINES = [
  "read → 4 papers, 34 facts, every value pinned to its cell or line",
  "check → every fact against every paper · 5 blockers · No-Go",
  "fix → you accept 1,840 kg from PL H14 · re-checked · 4 blockers left",
  "send → nothing blocks · pack written · owner says “haan, bhej do” · CHA package sent",
];
const HUB_STATE = ["reading", "checking", "fixing", "ready"];

const TONE = {
  info: "border-signal/60 text-signal",
  risk: "border-v-mismatch/70 text-v-mismatch",
  good: "border-v-match/70 text-v-match",
} as const;

function InputBox({ i, step, reduce }: { i: number; step: FlowStep; reduce: boolean | null }) {
  const { icon: Icon, k, v, s } = INPUTS[i];
  const on = step === 0;
  return (
    <div className={cn("flex h-full min-w-0 items-center gap-2.5 rounded-[6px] border bg-surface px-3 transition-colors duration-500", on ? "border-signal/60" : "border-hairline-strong")}>
      <Icon className={cn("size-4 shrink-0 transition-colors duration-500", on ? "text-signal" : "text-muted-foreground")} strokeWidth={1.6} aria-hidden />
      <span className="min-w-0">
        <span className="block truncate text-[13px] leading-5"><span className="md:hidden">{s}</span><span className="hidden md:inline">{k}</span></span>
        <span className="block overflow-hidden text-[11.5px] leading-4 text-muted-foreground">
          {on && !reduce ? (
            <motion.span key={`t${i}`} initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: 0.7, delay: 0.2 + i * 0.3, ease: "linear" }} className="block truncate font-mono">{v}</motion.span>
          ) : <span className="block truncate font-mono">{v}</span>}
        </span>
      </span>
    </div>
  );
}

function OutputBox({ i, step, reduce }: { i: number; step: FlowStep; reduce: boolean | null }) {
  const o = OUTPUTS[i];
  const on = step >= o.at;
  // the findings box turns from No-Go to cleared once the pack goes out
  const cleared = i === 1 && step === 3;
  const tag = cleared ? "cleared" : o.tag;
  const tone = cleared ? "good" : o.tone;
  return (
    <div className={cn("flex h-full min-w-0 flex-col justify-center rounded-[6px] border bg-surface px-3 transition-colors duration-500", on ? "border-hairline-strong" : "border-hairline")}>
      <span className={cn("block truncate text-[13px] leading-5 transition-colors duration-500", !on && "text-muted-foreground")}>{o.k}</span>
      <span className="flex items-center justify-between gap-2">
        <span className="hidden min-w-0 truncate text-[11.5px] leading-5 text-muted-foreground md:block">{on ? (cleared ? "0 blockers, all decided" : i === 1 && step === 2 ? "4 blockers left" : o.v) : "waiting…"}</span>
        <motion.span
          key={tag}
          initial={false}
          animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 1.3 }}
          transition={{ duration: reduce ? 0 : 0.24, delay: on && !reduce ? 0.35 : 0, ease: EASE }}
          className={cn("ml-auto shrink-0 rounded-[3px] border px-1.5 font-mono text-[10.5px] font-medium leading-[18px]", TONE[tone])}
        >
          {tag}
        </motion.span>
      </span>
    </div>
  );
}

function Hub({ step, reduce }: { step: FlowStep; reduce: boolean | null }) {
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: reduce ? 0 : 0.25 } };
  return (
    <div className="flex h-full min-w-0 flex-col rounded-[8px] border border-hairline-strong bg-surface">
      <div className="flex items-center gap-2 border-b border-hairline px-3 py-2.5">
        <Mark className="size-5" />
        <span className="text-[14px] font-medium tracking-[-0.01em]">NiryatIQ</span>
        <span className="ml-auto whitespace-nowrap font-mono text-[11px] text-muted-foreground">{HUB_STATE[step]}</span>
      </div>
      <div className="relative min-h-[196px] flex-1 p-3">
        <AnimatePresence mode="wait" initial={false}>
          {step === 0 && (
            <motion.ul key="read" {...fade} className="grid gap-1.5">
              {FACTS.map(([k, v, src], i) => (
                <motion.li key={k} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.3 + i * 0.28, ease: EASE }}
                  className={cn("grid grid-cols-[1fr_auto] items-baseline gap-x-2 rounded-[4px] border px-2 py-1.5", k === "totals.gross_kg" ? "border-signal/50 bg-brand-soft" : "border-hairline")}>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">{k}</span>
                  <span className="font-mono text-[10.5px] text-signal">{src}</span>
                  <span className="col-span-2 truncate text-[13px] font-medium">{v}</span>
                </motion.li>
              ))}
            </motion.ul>
          )}
          {step === 1 && (
            <motion.ul key="check" {...fade} className="grid gap-1">
              {RULES.map((r, i) => (
                <motion.li key={r.id} initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: 0.15 + i * 0.22, ease: EASE }}
                  className="flex items-center gap-2 py-0.5 text-[12px]">
                  {r.bad ? <X className="size-3.5 shrink-0 text-v-mismatch" strokeWidth={2.5} aria-hidden /> : <Check className="size-3.5 shrink-0 text-v-match" strokeWidth={2.5} aria-hidden />}
                  <span className="w-[62px] shrink-0 font-mono text-[11px] text-muted-foreground">{r.id}</span>
                  <span className="truncate">{r.t}</span>
                </motion.li>
              ))}
              <motion.li initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 1.4 }} className="mt-1.5 border-t border-hairline pt-2 font-mono text-[11px] text-muted-foreground">
                + PRC-001 price, DOC-002 invoice number · <span className="text-v-mismatch">5 blockers</span>
              </motion.li>
            </motion.ul>
          )}
          {step === 2 && (
            <motion.div key="fix" {...fade} className="grid gap-2">
              <p className="font-mono text-[11px] text-muted-foreground">WGT-002 · gross weight</p>
              <div className="grid grid-cols-2 gap-1.5 text-[12.5px]">
                <div className="rounded-[4px] border border-v-mismatch/40 bg-v-mismatch-soft px-2 py-1.5"><span className="block font-mono text-[10.5px] text-muted-foreground">invoice</span><s className="decoration-v-mismatch/60">1,480 kg</s></div>
                <div className="rounded-[4px] border border-v-match/40 bg-v-match-soft px-2 py-1.5"><span className="block font-mono text-[10.5px] text-muted-foreground">packing list H14</span><b className="font-medium">1,840 kg</b></div>
              </div>
              <p className="text-[12px] leading-5 text-muted-ink">Two papers, two weights. You pick the right one, and the reason is kept with it.</p>
              <motion.span initial={reduce ? false : { scale: 1 }} animate={reduce ? undefined : { scale: [1, 0.96, 1] }} transition={{ delay: 0.9, duration: 0.3 }}
                className="mt-0.5 inline-flex h-9 w-fit items-center gap-1.5 rounded-[6px] bg-brand px-3 text-[13px] font-medium text-brand-ink">
                <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> Accept 1,840 kg
              </motion.span>
            </motion.div>
          )}
          {step === 3 && (
            <motion.div key="send" {...fade} className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <div className="relative size-[72px]">
                <svg viewBox="0 0 76 76" className="size-full -rotate-90" aria-hidden>
                  <circle cx="38" cy="38" r="32" fill="none" stroke="var(--hairline-strong)" strokeWidth="4" />
                  <motion.circle cx="38" cy="38" r="32" fill="none" stroke="var(--v-match)" strokeWidth="4" strokeLinecap="round" strokeDasharray={201} initial={{ strokeDashoffset: reduce ? 0 : 201 }} animate={{ strokeDashoffset: 0 }} transition={{ duration: reduce ? 0 : 1, ease: EASE }} />
                </svg>
                <span className="absolute inset-0 grid place-items-center font-display text-[30px] text-v-match">Go</span>
              </div>
              <p className="text-[12px] text-muted-foreground">5 of 5 blockers decided</p>
              <motion.p initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.9, duration: 0.35 }}
                className="inline-flex items-center gap-1.5 rounded-[10px] rounded-bl-[3px] bg-surface-2 px-2.5 py-1.5 text-[12.5px]">
                <Phone className="size-3.5 text-muted-foreground" aria-hidden /> &ldquo;haan, bhej do&rdquo;
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* Wires from a left box (x=30) or right box (x=70) into the middle panel. Percent space; strokes stay 1 px. */
const Y = [11, 34, 57, 80];
const MID_Y = [40, 47, 53, 60];
const wire = (side: "in" | "out", i: number) => {
  const y = Y[i] + 6, h = MID_Y[i];
  return side === "in" ? `M30 ${y} C 34 ${y}, 30 ${h}, 34.5 ${h}` : `M65.5 ${h} C 70 ${h}, 66 ${y}, 70 ${y}`;
};

export function FlowPanel({ step, className }: { step: FlowStep; className?: string }) {
  const reduce = useReducedMotion();
  const liveIn = step <= 1;
  return (
    <div className={className} data-testid="flow-panel" data-step={step}>
      {/* desktop and tablet: three columns with curved wires */}
      <div className="relative hidden h-[372px] md:block">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
          {[0, 1, 2, 3].map((i) => {
            const outLive = step >= OUTPUTS[i].at && step === OUTPUTS[i].at;
            return (
              <g key={i}>
                <path d={wire("in", i)} fill="none" stroke={liveIn ? "var(--signal)" : "var(--hairline-strong)"} strokeWidth="1" vectorEffect="non-scaling-stroke" className={cn("transition-colors duration-500", liveIn && !reduce && "dg-wire-live")} />
                <path d={wire("out", i)} fill="none" stroke={step >= OUTPUTS[i].at ? "var(--signal)" : "var(--hairline-strong)"} strokeWidth="1" vectorEffect="non-scaling-stroke" className={cn("transition-colors duration-500", outLive && !reduce && "dg-wire-live")} />
              </g>
            );
          })}
        </svg>
        {[0, 1, 2, 3].map((i) => (
          <div key={`l${i}`} className="absolute left-0 w-[30%]" style={{ top: `${Y[i]}%`, height: "12%" }}><InputBox i={i} step={step} reduce={reduce} /></div>
        ))}
        <div className="absolute inset-y-0 left-[34.5%] w-[31%]"><Hub step={step} reduce={reduce} /></div>
        {[0, 1, 2, 3].map((i) => (
          <div key={`r${i}`} className="absolute right-0 w-[30%]" style={{ top: `${Y[i]}%`, height: "12%" }}><OutputBox i={i} step={step} reduce={reduce} /></div>
        ))}
      </div>

      {/* phones: the same story stacked */}
      <div className="grid md:hidden">
        <div className="grid grid-cols-2 gap-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[52px]"><InputBox i={i} step={step} reduce={reduce} /></div>)}</div>
        <Drop live={liveIn} reduce={reduce} />
        <Hub step={step} reduce={reduce} />
        <Drop live={!liveIn} reduce={reduce} />
        <div className="grid grid-cols-2 gap-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[50px]"><OutputBox i={i} step={step} reduce={reduce} /></div>)}</div>
      </div>

      <p className="mt-3 overflow-hidden rounded-[6px] border border-hairline bg-surface px-3 py-2 font-mono text-[12px] leading-5" data-testid="flow-line">
        <span className="text-signal">{step + 1}/4</span>{" "}
        <motion.span key={step} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="text-muted-foreground">{LINES[step]}</motion.span>
      </p>
    </div>
  );
}

function Drop({ live, reduce }: { live: boolean; reduce: boolean | null }) {
  return (
    <svg viewBox="0 0 2 24" className="mx-auto h-6 w-[2px]" aria-hidden>
      <path d="M1 0V24" stroke={live ? "var(--signal)" : "var(--hairline-strong)"} strokeWidth="1.5" className={cn("transition-colors duration-500", live && !reduce && "dg-wire-live")} />
    </svg>
  );
}
