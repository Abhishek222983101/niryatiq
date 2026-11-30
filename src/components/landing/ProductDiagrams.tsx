"use client";

/* Two product diagrams, each with its own purpose, both autoplaying with clickable captions:
   - IncentiveSection: where the ₹ comes from, built from a real pack's numbers.
   - DocCheckSection: two documents are read, compared, and the disagreements named. */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Check, FileText, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";
import { Captions, Frame, useAutoplay } from "./Diagram";

const EASE = [0.22, 1, 0.36, 1] as const;
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function Split({ eyebrow, title, text, points, children, flip }: { eyebrow: string; title: string; text: string; points: [string, string][]; children: React.ReactNode; flip?: boolean }) {
  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:gap-14", flip ? "lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)]" : "lg:grid-cols-[minmax(280px,0.6fr)_minmax(0,1.4fr)]")}>
      <div className={cn(flip && "lg:order-2")}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="font-display text-[40px] leading-[0.98] text-balance md:text-[56px]">{title}</h2>
        <p className="mt-5 max-w-[46ch] text-[16px] leading-7 text-muted-foreground">{text}</p>
        <dl className="mt-7 grid gap-4">
          {points.map(([t, d]) => (
            <div key={t} className="border-l border-hairline-strong pl-4">
              <dt className="text-[15px] font-medium">{t}</dt>
              <dd className="mt-0.5 max-w-[42ch] text-[14px] leading-6 text-muted-foreground">{d}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={cn(flip && "lg:order-1")}>{children}</div>
    </div>
  );
}

/* ---------- incentives ---------- */
export type IncentiveRow = { scheme: string; name: string; amount: number | null; eligible: boolean; formula: string; why?: string };

export function IncentiveSection({ rows, fob, buyerSaving, dutyFrom, dutyTo }: { rows: IncentiveRow[]; fob: number; buyerSaving: number; dutyFrom: number; dutyTo: number }) {
  const [ap, rootRef] = useAutoplay(3, 4800);
  const reduce = useReducedMotion();
  const shown = rows.filter((r) => (r.eligible && (r.amount ?? 0) > 0) || r.why);
  const max = Math.max(...rows.map((r) => r.amount ?? 0), 1);
  const total = rows.reduce((s, r) => s + (r.eligible ? (r.amount ?? 0) : 0), 0);
  const step = ap.step;
  return (
    <div ref={rootRef}>
      <Split
        eyebrow="Incentives"
        title="Money on the table, worked out line by line."
        text="Each scheme has its own rate, its own cap and its own exclusions. NiryatIQ applies them to your exact code and value, and shows the formula so you can check it."
        points={[
          ["Exclusions are enforced", "RoDTEP and RoSCTL cannot be claimed together on the same item. The one you can't claim is shown, with the reason."],
          ["Caps are applied", "RoDTEP is halved outside HS chapters 1–24. The rate you see is the capped one."],
          ["The buyer's side is separate", "Duty saved under a trade deal belongs to your buyer. We show it as theirs, never added to yours."],
        ]}
      >
        <Frame ap={ap} label="[ example · Ramesh, t-shirts to the UK ]">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
            <div className="flex items-center justify-between border border-hairline bg-surface px-3 py-2 text-[13px]">
              <span className="text-muted-foreground">FOB value</span>
              <span className="font-mono">{inr(fob)}</span>
            </div>
            {shown.map((r, i) => {
              const grown = step >= 1;
              const dead = !r.eligible;
              return (
                <div key={r.scheme} className="border border-hairline bg-surface px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className={cn("text-[14px] font-medium transition-colors duration-500", dead && grown && "text-muted-foreground line-through decoration-[var(--risk)]")}>{r.name}</span>
                    <span className="font-mono text-[13px]">
                      {dead ? (grown ? <span className="text-[var(--risk)]">can&apos;t claim</span> : "") : grown ? <span className="text-[var(--good)]">{inr(r.amount ?? 0)}</span> : ""}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11.5px] text-muted-foreground">{dead && grown && r.why ? r.why : r.formula}</p>
                  <div className="mt-2 h-[4px] bg-hairline-strong">
                    <motion.div
                      className={cn("h-full", dead ? "bg-[var(--risk)]/60" : "bg-[var(--good)]")}
                      initial={false}
                      animate={{ width: grown ? (dead ? "100%" : `${Math.max(6, ((r.amount ?? 0) / max) * 100)}%`) : "0%" }}
                      transition={{ duration: reduce ? 0 : 0.9, delay: reduce ? 0 : 0.15 + i * 0.15, ease: EASE }}
                    />
                  </div>
                </div>
              );
            })}
            <AnimatePresence initial={false}>
              {step >= 2 && (
                <motion.div key="sum" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: EASE }} className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
                  <div className="border border-[var(--good)]/40 bg-surface px-3 py-2.5 shadow-[inset_0_0_0_100px_color-mix(in_srgb,var(--good)_6%,transparent)]">
                    <p className="text-[12px] text-muted-foreground">You claim</p>
                    <p className="font-display text-[34px] leading-none text-[var(--good)]">{inr(total)}</p>
                  </div>
                  <div className="border border-hairline bg-surface px-3 py-2.5">
                    <p className="text-[12px] text-muted-foreground">Your UK buyer saves</p>
                    <p className="font-display text-[34px] leading-none">{inr(buyerSaving)}</p>
                    <p className="mt-0.5 font-mono text-[11.5px] text-muted-foreground">duty {dutyFrom}% → {dutyTo}%</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Frame>
        <Captions ap={ap} steps={[{ title: "Start from the value" }, { title: "Apply each scheme's rule" }, { title: "Add up, buyer separate" }]} />
      </Split>
    </div>
  );
}

/* ---------- document check ---------- */
const INV = [["HS code", "6109.90.00", true], ["Quantity", "5,000 pcs", false], ["Net weight", "1,250 kg", false], ["Gross weight", "1,420 kg", false]] as const;
const PKG = [["HS code", "6109.10.00", true], ["Quantity", "4,800 pcs", true], ["Net weight", "1,450 kg", true], ["Gross weight", "1,420 kg", false]] as const;
const FINDINGS = [
  ["Tariff code differs between documents", "Use one code on every document."],
  ["Quantity does not match", "Recount the cartons or fix the wrong document."],
  ["Net weight is more than gross weight", "Re-weigh or swap the two figures."],
];

function Sheet({ title, icon: Icon, rows, step }: { title: string; icon: typeof FileText; rows: readonly (readonly [string, string, boolean])[]; step: number }) {
  return (
    <div className="min-w-0 border border-hairline bg-surface">
      <div className="flex items-center gap-2 border-b border-hairline px-3 py-2">
        <Icon className="size-4 text-muted-foreground" strokeWidth={1.6} aria-hidden />
        <span className="text-[13px] font-medium">{title}</span>
        <span className="ml-auto font-mono text-[11px] text-muted-foreground">{step === 0 ? "reading…" : "read"}</span>
      </div>
      <ul className="grid gap-px p-2">
        {rows.map(([k, v, bad], i) => (
          <motion.li
            key={k}
            initial={false}
            animate={{ backgroundColor: step === 0 ? ["rgba(31,71,184,0)", "rgba(31,71,184,0.12)", "rgba(31,71,184,0)"] : "rgba(31,71,184,0)" }}
            transition={step === 0 ? { duration: 1.3, delay: i * 0.3, repeat: Infinity, repeatDelay: 0.6 } : { duration: 0.3 }}
            className={cn("flex items-center justify-between gap-2 px-2 py-1.5 text-[12.5px] transition-colors duration-500", step >= 1 && bad ? "!bg-[var(--risk)]/[0.08]" : "")}
          >
            <span className="text-muted-foreground">{k}</span>
            <span className={cn("font-mono transition-colors duration-500", step >= 1 && bad && "text-[var(--risk)]")}>{v}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

export function DocCheckSection() {
  const [ap, rootRef] = useAutoplay(3, 5000);
  const reduce = useReducedMotion();
  const step = ap.step;
  return (
    <div ref={rootRef}>
      <Split
        flip
        eyebrow="Document check"
        title="Catch the mismatch before customs does."
        text="Upload your invoice and packing list. NiryatIQ reads both, compares every field that must agree, and names each difference in plain words with the fix."
        points={[
          ["Fields that must agree", "HS code, quantity, net and gross weight, invoice total, incoterm, currency and consignee."],
          ["Arithmetic too", "Net weight above gross, or unit price × quantity not matching the total, are flagged."],
          ["One finding per problem", "Each finding shows both values side by side, why it matters and what to do."],
        ]}
      >
        <Frame ap={ap} label="[ example · the demo files with mistakes ]">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
            <Sheet title="Invoice" icon={FileText} rows={INV} step={step} />
            <Sheet title="Packing list" icon={Package} rows={PKG} step={step} />
          </div>
          <div className="mt-2 min-h-[132px]">
            <AnimatePresence mode="wait" initial={false}>
              {step === 2 ? (
                <motion.ul key="f" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
                  {FINDINGS.map(([t, fix], i) => (
                    <motion.li key={t} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.18, duration: 0.35, ease: EASE }} className="flex items-start gap-2.5 border border-hairline bg-surface px-3 py-2">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--risk)]" strokeWidth={1.8} aria-hidden />
                      <span className="min-w-0 text-[13px] leading-5">
                        <span className="font-medium">{t}</span>
                        <span className="block text-muted-foreground">{fix}</span>
                      </span>
                    </motion.li>
                  ))}
                </motion.ul>
              ) : (
                <motion.p key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 border border-hairline bg-surface px-3 py-2.5 font-mono text-[12px] text-muted-foreground">
                  <Check className="size-3.5 text-signal" aria-hidden /> {step === 0 ? "reading both PDFs, extracting fields" : "comparing 8 fields that must agree → 3 differ"}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </Frame>
        <Captions ap={ap} steps={[{ title: "Read both documents" }, { title: "Compare the fields" }, { title: "Name each problem" }]} />
      </Split>
    </div>
  );
}
