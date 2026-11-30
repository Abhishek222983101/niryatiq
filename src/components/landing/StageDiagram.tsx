"use client";

/* One diagram, four states. Left card = what you give, middle card = what NiryatIQ does, right card = what comes out.
   Dashed arrows carry the label of the move. On phones only the card that matters for the step is shown. */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, FileText, Package, Type } from "lucide-react";
import { cn } from "@/lib/utils";

export type Step = 0 | 1 | 2 | 3;
const EASE = [0.22, 1, 0.36, 1] as const;

const FOCUS: Record<Step, "left" | "mid" | "right"> = { 0: "left", 1: "mid", 2: "mid", 3: "right" };
const ARROWS: Record<Step, [string, string]> = {
  0: ["describes", "waits"],
  1: ["searches 18 lines", "picks one"],
  2: ["facts in", "20 rules run"],
  3: ["facts in", "stamps every line"],
};

const CANDIDATES = [
  { code: "6109.10.00", d: "T-shirts, knitted, of cotton", s: 98 },
  { code: "6109.90.90", d: "T-shirts, knitted, other fibres", s: 45 },
  { code: "6105.10.90", d: "Men's shirts, knitted, cotton", s: 30 },
  { code: "6205.20.00", d: "Men's shirts, woven, cotton", s: 12 },
];
const RULES = [
  ["DOC-SB-001", "Shipping bill"],
  ["REG-RCMC-AEPC", "RCMC from AEPC"],
  ["FTA-UK-POO", "Proof of origin, CETA"],
  ["DST-UK-LABEL", "Fibre-content labels"],
  ["GST-LUT-001", "GST LUT (RFD-11)"],
];
const PACK = [
  ["Shipping bill", "REQUIRED"],
  ["Proof of origin, CETA", "REQUIRED"],
  ["RoSCTL rebate  ₹72,600", "CLAIM"],
  ["UK duty  12% → 0%", "0% DUTY"],
] as const;

function Card({ title, aside, children, on, className }: { title: string; aside?: string; children: React.ReactNode; on: boolean; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-[3px] border bg-surface transition-colors duration-500", on ? "border-hairline-strong shadow-[0_1px_0_var(--hairline)]" : "border-hairline", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-hairline px-3.5 py-2.5">
        <p className="whitespace-nowrap text-[13px] font-medium">{title}</p>
        {aside && <p className="shrink-0 font-mono text-[11px] text-muted-foreground">{aside}</p>}
      </div>
      <div className="min-h-[148px] p-3.5 md:min-h-[176px]">{children}</div>
    </div>
  );
}

function Arrow({ label, active }: { label: string; active: boolean }) {
  return (
    <div className="relative hidden w-[60px] shrink-0 flex-col items-center justify-center md:flex lg:w-[72px]" aria-hidden>
      <span className="mb-2 text-center font-mono text-[11px] leading-tight text-muted-foreground">{label}</span>
      <span className={cn("relative block h-px w-full border-t border-dashed transition-colors duration-500", active ? "border-signal" : "border-hairline-strong")}>
        <span className={cn("absolute -right-px -top-[3px] size-[5px] rotate-45 border-r border-t transition-colors duration-500", active ? "border-signal" : "border-hairline-strong")} />
      </span>
    </div>
  );
}

function Typed({ text }: { text: string }) {
  return (
    <motion.span initial={{ clipPath: "inset(0 100% 0 0)" }} animate={{ clipPath: "inset(0 0% 0 0)" }} transition={{ duration: 0.9, ease: "linear" }} className="inline-block whitespace-nowrap">
      {text}
    </motion.span>
  );
}

export function StageDiagram({ step, className }: { step: Step; className?: string }) {
  const reduce = useReducedMotion();
  const focus = FOCUS[step];
  const [a1, a2] = ARROWS[step];
  const show = (side: "left" | "mid" | "right") => cn(focus === side ? "block" : "hidden md:block");

  return (
    <div className={cn("relative", className)}>
      {/* [ example ] tag + corner ticks in signal blue, like the dotted frame it sits in */}
      <div className="relative border border-dashed border-hairline-strong bg-[radial-gradient(var(--hairline-strong)_1px,transparent_1px)] [background-size:14px_14px] p-3 md:p-5">
        {["left-[-1px] top-[-1px] border-l border-t", "right-[-1px] top-[-1px] border-r border-t", "bottom-[-1px] left-[-1px] border-b border-l", "bottom-[-1px] right-[-1px] border-b border-r"].map((c) => (
          <span key={c} className={cn("pointer-events-none absolute size-2.5 border-signal", c)} aria-hidden />
        ))}
        <p className="mb-3 text-right font-mono text-[11px] text-muted-foreground">[ example ]</p>

        <div className="flex items-stretch gap-0">
          {/* LEFT: what you give */}
          <div className={cn("min-w-0 flex-1", show("left"))}>
            <Card title="Your shipment" on={focus === "left"}>
              <div className="grid gap-2.5 text-[13px]">
                <div className="flex items-start gap-2.5">
                  <Type className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
                  <p className="min-w-0 overflow-hidden leading-5">{step === 0 ? <Typed key="t" text="100% cotton knitted t-shirts" /> : "100% cotton knitted t-shirts"}</p>
                </div>
                <div className="grid gap-1.5 font-mono text-[12px]">
                  <span className="rounded-[3px] border border-hairline px-2 py-1.5">United Kingdom</span>
                  <span className="rounded-[3px] border border-hairline px-2 py-1.5">₹12,00,000 FOB</span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[12px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-hairline px-2 py-1"><FileText className="size-3.5" strokeWidth={1.6} />Invoice</span>
                  <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-hairline px-2 py-1"><Package className="size-3.5" strokeWidth={1.6} />Packing list</span>
                </div>
              </div>
            </Card>
          </div>

          <Arrow label={a1} active={step >= 1} />

          {/* MIDDLE: what NiryatIQ does */}
          <div className={cn("min-w-0 flex-1", show("mid"))}>
            <Card title={step === 2 ? "Rules engine" : "Tariff search"} aside={step === 2 ? "20 rules" : step === 1 ? "AI picks" : "idle"} on={focus === "mid"}>
              <AnimatePresence mode="wait" initial={false}>
                {step <= 1 && (
                  <motion.ul key="cand" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="grid gap-1.5">
                    {CANDIDATES.map((c, i) => {
                      const top = step === 1 && i === 0;
                      return (
                        <li key={c.code} className={cn("grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-[3px] border px-2 py-1.5 text-[12px] transition-colors duration-500", top ? "border-signal bg-[var(--brand-soft)]" : "border-hairline", step === 0 && "text-muted-foreground")}>
                          <span className="font-mono">{c.code}</span>
                          <span className="hidden truncate text-muted-foreground sm:block">{c.d}</span>
                          <span className="relative h-1 w-10 overflow-hidden rounded-full bg-hairline-strong">
                            <motion.span className={cn("absolute inset-y-0 left-0 rounded-full", top ? "bg-signal" : "bg-muted-foreground")} initial={{ width: 0 }} animate={{ width: step === 1 ? `${c.s}%` : "0%" }} transition={{ duration: 0.8, delay: 0.15 + i * 0.08, ease: EASE }} />
                          </span>
                        </li>
                      );
                    })}
                    {step === 1 && <li className="mt-0.5 font-mono text-[11px] text-signal">AI picks 6109.10.00 · 98% sure</li>}
                  </motion.ul>
                )}
                {step >= 2 && (
                  <motion.ul key="rules" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-1.5">
                    {RULES.map(([id, what], i) => (
                      <motion.li key={id} initial={reduce ? false : { opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: i * 0.12, ease: EASE }} className="grid grid-cols-[14px_1fr] items-center gap-2 text-[12px]">
                        <Check className="size-3.5 text-[var(--good)]" strokeWidth={2.25} />
                        <span className="truncate"><span className="font-mono text-muted-foreground">{id}</span> {what}</span>
                      </motion.li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </Card>
          </div>

          <Arrow label={a2} active={step >= 2} />

          {/* RIGHT: what comes out */}
          <div className={cn("min-w-0 flex-1", show("right"))}>
            <Card title="Readiness pack" aside={step === 3 ? "12 docs" : "empty"} on={focus === "right"}>
              <ul className="grid gap-1.5">
                {PACK.map(([t, tag], i) => {
                  const on = step === 3;
                  return (
                    <motion.li key={t} initial={false} animate={{ x: on ? 0 : -4 }} transition={{ duration: 0.4, delay: on ? i * 0.14 : 0 }} className={cn("flex items-center justify-between gap-2 border-b border-hairline pb-1.5 text-[12px] transition-colors duration-500 last:border-b-0", !on && "text-muted-foreground")}>
                      <span className="truncate">{t}</span>
                      <motion.span initial={false} animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 1.3, rotate: on ? -4 : -12 }} transition={{ duration: 0.22, delay: on ? 0.2 + i * 0.14 : 0, ease: EASE }} className={cn("shrink-0 rounded-[3px] border-[1.5px] px-1.5 py-px font-mono text-[11px] font-semibold tracking-[0.06em]", tag === "REQUIRED" ? "border-[var(--stamp)] text-[var(--stamp)]" : "border-[var(--good)] text-[var(--good)]")}>
                        {tag}
                      </motion.span>
                    </motion.li>
                  );
                })}
              </ul>
            </Card>
          </div>
        </div>

        {/* hand-off strip: dots travel exporter -> NiryatIQ -> ICEGATE · DGFT · buyer when the pack is out */}
        <div className="mt-4 hidden border-t border-dashed border-hairline-strong pt-4 md:block">
          <p className="font-mono text-[11px] text-muted-foreground">Hand-off</p>
          <div className="relative mt-3 grid grid-cols-3 items-start text-center text-[12px]">
            <span className="absolute left-[16.7%] right-[16.7%] top-[5px] border-t border-dashed border-hairline-strong" aria-hidden />
            {step === 3 && !reduce && (
              <span className="pointer-events-none absolute left-[16.7%] right-[16.7%] top-[2px] flex justify-between" aria-hidden>
                {Array.from({ length: 8 }).map((_, i) => (
                  <motion.span key={i} className="size-[7px] rounded-full bg-signal" animate={{ opacity: [0.15, 1, 0.15] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.12 }} />
                ))}
              </span>
            )}
            {[["Exporter", ""], ["NiryatIQ", "pack"], ["ICEGATE · DGFT · UK buyer", "filing"]].map(([t, sub], i) => (
              <div key={t} className="relative">
                <span className={cn("mx-auto block size-[11px] border bg-surface", i === 1 ? "border-signal" : "border-hairline-strong")} />
                <p className="mt-2">{t}</p>
                {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
