"use client";

/* "One sentence, start to finish": what you give (left), what NiryatIQ does (hub), what comes out (right).
   Curved wires carry the work from one side to the next; the live wire's dashes travel. Four steps, driven from outside. */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, FileText, Globe2, IndianRupee, Package, Type } from "lucide-react";
import { Mark } from "@/components/site/Mark";
import { cn } from "@/lib/utils";

export type Step = 0 | 1 | 2 | 3;
const EASE = [0.22, 1, 0.36, 1] as const;

const INPUTS = [
  { icon: Type, k: "Product", v: "Cotton knitted t-shirts", s: "T-shirts" },
  { icon: Globe2, k: "Destination", v: "United Kingdom", s: "UK, by sea" },
  { icon: IndianRupee, k: "Value", v: "₹12,00,000 FOB", s: "₹12 lakh" },
  { icon: FileText, k: "Documents", v: "Invoice, packing list", s: "2 files" },
];
const OUTPUTS = [
  { k: "Shipping bill", s: "Shipping bill", v: "File on ICEGATE", tag: "REQUIRED", tone: "stamp" },
  { k: "Proof of origin, CETA", s: "Origin proof", v: "Gets UK duty to 0%", tag: "REQUIRED", tone: "stamp" },
  { k: "RoSCTL rebate", s: "RoSCTL ₹72,600", v: "₹72,600 to claim", tag: "CLAIM", tone: "good" },
  { k: "UK import duty", s: "UK duty 12→0%", v: "12% → 0%", tag: "BUYER SAVES", tone: "good" },
] as const;
const CANDIDATES = [
  ["6109.10.00", "T-shirts, knitted, cotton", 98],
  ["6109.90.90", "T-shirts, other fibres", 41],
  ["6105.10.90", "Shirts, knitted, cotton", 27],
] as const;
const RULES = ["Shipping bill", "RCMC from AEPC", "Proof of origin, CETA", "Fibre-content labels", "GST LUT (RFD-11)"];
const LINES = [
  'describe "100% cotton knitted t-shirts" → United Kingdom',
  "classify → 6109.10.00 · 98% sure · prompt screened",
  "run 20 rules → 12 documents · 2 schemes · 1 trade deal",
  "pack ready → every line cited · ₹97,800 to claim",
];

const TONE = { stamp: "border-[var(--stamp)] text-[var(--stamp)]", good: "border-[var(--good)] text-[var(--good)]" };

function InputBox({ i, step, reduce }: { i: number; step: Step; reduce: boolean | null }) {
  const { icon: Icon, k, v, s } = INPUTS[i];
  return (
    <div className={cn("flex h-full min-w-0 items-center gap-2.5 border bg-surface px-3 transition-colors duration-500", step === 0 ? "border-signal/60" : "border-hairline")}>
      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.6} aria-hidden />
      <span className="min-w-0">
        <span className="block text-[11px] leading-4 text-muted-foreground">{k}</span>
        <span className="block overflow-hidden text-[13px] leading-5">
          {step === 0 && !reduce ? (
            <motion.span key={`t${i}`} initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: 0.8, delay: 0.25 + i * 0.35, ease: "linear" }} className="block whitespace-nowrap">
              <span className="md:hidden">{s}</span><span className="hidden md:inline">{v}</span>
            </motion.span>
          ) : (
            <span className="block truncate"><span className="md:hidden">{s}</span><span className="hidden md:inline">{v}</span></span>
          )}
        </span>
      </span>
    </div>
  );
}

function OutputBox({ i, step, reduce }: { i: number; step: Step; reduce: boolean | null }) {
  const o = OUTPUTS[i];
  const on = step === 3;
  return (
    <div className={cn("flex h-full min-w-0 flex-col justify-center border bg-surface px-3 transition-colors duration-500", on ? "border-hairline-strong" : "border-hairline")}>
      <span className={cn("block truncate text-[13px] leading-5 transition-colors duration-500", !on && "text-muted-foreground")}><span className="md:hidden">{o.s}</span><span className="hidden md:inline">{o.k}</span></span>
      <span className="flex items-center justify-between gap-2">
        <span className="hidden min-w-0 truncate text-[12px] leading-5 text-muted-foreground md:block">{on ? o.v : "waiting for the rules"}</span>
        <motion.span
          initial={false}
          animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 1.35 }}
          transition={{ duration: reduce ? 0 : 0.22, delay: on && !reduce ? 0.25 + i * 0.16 : 0, ease: EASE }}
          className={cn("ml-auto shrink-0 border-[1.5px] px-1.5 font-mono text-[10.5px] font-semibold leading-[18px] tracking-[0.05em]", TONE[o.tone])}
        >
          {o.tag}
        </motion.span>
      </span>
    </div>
  );
}

function Hub({ step, reduce }: { step: Step; reduce: boolean | null }) {
  return (
    <div className={cn("flex h-full min-w-0 flex-col border bg-surface transition-colors duration-500", step === 1 || step === 2 ? "border-hairline-strong shadow-[0_1px_0_var(--hairline)]" : "border-hairline")}>
      <div className="flex items-center gap-2 border-b border-hairline px-3 py-2.5">
        <Mark className="size-5" />
        <span className="text-[14px] font-medium tracking-[-0.01em]">NiryatIQ</span>
        <span className="ml-auto font-mono text-[11px] text-muted-foreground">{["ready", "AI picks", "20 rules", "pack ready"][step]}</span>
      </div>
      <div className="relative min-h-[150px] flex-1 p-3">
        <AnimatePresence mode="wait" initial={false}>
          {step === 0 && (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid h-full content-center gap-2">
              {[78, 56, 68].map((w, i) => (
                <span key={i} className="block h-2 rounded-full bg-hairline" style={{ width: `${w}%` }} />
              ))}
              <p className="mt-1 text-[12px] text-muted-foreground">Waiting for a shipment…</p>
            </motion.div>
          )}
          {step === 1 && (
            <motion.ul key="cand" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-1.5">
              {CANDIDATES.map(([code, d, s], i) => (
                <li key={code} className={cn("grid grid-cols-[auto_1fr] items-center gap-x-2 border px-2 py-1.5", i === 0 ? "border-signal bg-[var(--brand-soft)]" : "border-hairline")}>
                  <span className="font-mono text-[12px]">{code}</span>
                  <span className="truncate text-[11px] text-muted-foreground">{d}</span>
                  <span className="relative col-span-2 mt-1 h-[3px] bg-hairline-strong">
                    <motion.span className={cn("absolute inset-y-0 left-0", i === 0 ? "bg-signal" : "bg-muted-foreground/60")} initial={{ width: 0 }} animate={{ width: `${s}%` }} transition={{ duration: reduce ? 0 : 0.9, delay: reduce ? 0 : 0.2 + i * 0.12, ease: EASE }} />
                  </span>
                </li>
              ))}
            </motion.ul>
          )}
          {step === 2 && (
            <motion.ul key="rules" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-1.5">
              {RULES.map((r, i) => (
                <motion.li key={r} initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: i * 0.22, ease: EASE }} className="flex items-center gap-2 text-[12px]">
                  <Check className="size-3.5 shrink-0 text-[var(--good)]" strokeWidth={2.25} aria-hidden />
                  <span className="truncate">{r}</span>
                </motion.li>
              ))}
              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">+ 15 more rules checked</p>
            </motion.ul>
          )}
          {step === 3 && (
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <div className="relative size-[76px]">
                <svg viewBox="0 0 76 76" className="size-full -rotate-90" aria-hidden>
                  <circle cx="38" cy="38" r="32" fill="none" stroke="var(--hairline-strong)" strokeWidth="4" />
                  <motion.circle cx="38" cy="38" r="32" fill="none" stroke="var(--good)" strokeWidth="4" strokeLinecap="round" strokeDasharray={201} initial={{ strokeDashoffset: 201 }} animate={{ strokeDashoffset: 0 }} transition={{ duration: reduce ? 0 : 1.1, ease: EASE }} />
                </svg>
                <span className="absolute inset-0 grid place-items-center font-display text-[24px] text-[var(--good)]">12/12</span>
              </div>
              <p className="text-[12px] text-muted-foreground">documents named</p>
              <p className="font-display text-[26px] leading-none text-[var(--good)]">₹97,800</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* Wire from a left box (x=30) or right box (x=70) into the hub edge. Percent space; strokes stay 1px. */
const Y = [11, 34, 57, 80];
const HUB_Y = [40, 47, 53, 60];
const wire = (side: "in" | "out", i: number) => {
  const y = Y[i] + 0;
  const h = HUB_Y[i];
  return side === "in" ? `M30 ${y + 6} C 34 ${y + 6}, 30 ${h}, 34.5 ${h}` : `M65.5 ${h} C 70 ${h}, 66 ${y + 6}, 70 ${y + 6}`;
};

export function HubDiagram({ step, className }: { step: Step; className?: string }) {
  const reduce = useReducedMotion();
  const liveIn = step <= 1;
  const liveOut = step >= 2;
  return (
    <div className={className}>
      {/* desktop and tablet: three columns with curved wires between them */}
      <div className="relative hidden h-[372px] md:block">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <path d={wire("in", i)} fill="none" stroke={liveIn ? "var(--signal)" : "var(--hairline-strong)"} strokeWidth="1" vectorEffect="non-scaling-stroke" className={cn("transition-colors duration-500", liveIn && !reduce && "dg-wire-live")} />
              <path d={wire("out", i)} fill="none" stroke={liveOut ? "var(--signal)" : "var(--hairline-strong)"} strokeWidth="1" vectorEffect="non-scaling-stroke" className={cn("transition-colors duration-500", liveOut && !reduce && "dg-wire-live")} />
            </g>
          ))}
        </svg>
        {[0, 1, 2, 3].map((i) => (
          <div key={`l${i}`} className="absolute left-0 w-[30%]" style={{ top: `${Y[i]}%`, height: "12%" }}>
            <InputBox i={i} step={step} reduce={reduce} />
          </div>
        ))}
        <div className="absolute inset-y-0 left-[34.5%] w-[31%]">
          <Hub step={step} reduce={reduce} />
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={`r${i}`} className="absolute right-0 w-[30%]" style={{ top: `${Y[i]}%`, height: "12%" }}>
            <OutputBox i={i} step={step} reduce={reduce} />
          </div>
        ))}
      </div>

      {/* phones: the same story stacked, dashes travel downward */}
      <div className="grid gap-0 md:hidden">
        <div className="grid grid-cols-2 gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[46px]"><InputBox i={i} step={step} reduce={reduce} /></div>
          ))}
        </div>
        <Drop live={liveIn} />
        <Hub step={step} reduce={reduce} />
        <Drop live={liveOut} />
        <div className="grid grid-cols-2 gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[58px]"><OutputBox i={i} step={step} reduce={reduce} /></div>
          ))}
        </div>
      </div>

      <p className="mt-3 overflow-hidden border border-hairline bg-surface px-3 py-2 font-mono text-[12px] leading-5" data-testid="hub-line">
        <span className="text-signal">{step + 1}/4</span>{" "}
        <motion.span key={step} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="text-muted-foreground">
          {LINES[step]}
        </motion.span>
      </p>
    </div>
  );
}

function Drop({ live }: { live: boolean }) {
  return (
    <svg viewBox="0 0 2 24" className="mx-auto h-6 w-[2px]" aria-hidden>
      <path d="M1 0V24" stroke={live ? "var(--signal)" : "var(--hairline-strong)"} strokeWidth="1.5" className={cn("transition-colors duration-500", live && "dg-wire-live")} />
    </svg>
  );
}
