"use client";

/* Scroll story. A rail fills as you scroll; the isometric machine advances one stage per step.
   Stage comes from scroll progress through the step list, so it is deterministic and never skips a step. */
import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";
import { IsoShipment } from "./IsoShipment";

const STEPS = [
  { n: "01", title: "Describe the shipment", text: "Product in plain words, destination, mode, FOB value and quantity. Hindi or English words both work. Add the invoice and packing list if you have them.", chip: "cotton knitted t-shirts → United Kingdom · ₹12,00,000" },
  { n: "02", title: "The AI reads it", text: "Your text is screened, then matched against real tariff lines. The AI may only choose among those lines and has to say why.", chip: "18 tariff lines searched · injection screen passed" },
  { n: "03", title: "The rules decide", text: "The tariff code, destination and value run through 20 versioned rules: documents, licences, carbon-tax flags, incentives and trade-deal duty.", chip: "6109.10.00 · 98% sure · 20 rules evaluated" },
  { n: "04", title: "Your pack goes out", text: "Every line stamped and cited: what to file on ICEGATE, what to claim from DGFT, what your UK buyer needs. Hand it to your forwarder in one click.", chip: "12 documents · ₹97,800 to claim · UK duty 12% → 0%" },
] as const;

function Brackets() {
  const t = "pointer-events-none absolute size-3 border-ink/30";
  return (
    <>
      <span className={cn(t, "left-1.5 top-1.5 border-l border-t")} aria-hidden />
      <span className={cn(t, "right-1.5 top-1.5 border-r border-t")} aria-hidden />
      <span className={cn(t, "bottom-1.5 left-1.5 border-b border-l")} aria-hidden />
      <span className={cn(t, "bottom-1.5 right-1.5 border-b border-r")} aria-hidden />
    </>
  );
}

export function HowItWorks() {
  const [active, setActive] = useState<0 | 1 | 2 | 3>(0);
  const list = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";

  const { scrollYProgress } = useScroll({ target: list, offset: ["start 62%", "end 62%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  useMotionValueEvent(scrollYProgress, "change", (v) => setActive(Math.max(0, Math.min(3, Math.floor(v * 4))) as 0 | 1 | 2 | 3));

  const Machine = (
    <div className="relative rounded-2xl border border-hairline p-3 [background-image:repeating-linear-gradient(135deg,var(--hairline)_0_1px,transparent_1px_10px)] md:p-5">
      <Brackets />
      <div className="rounded-xl border border-hairline bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-hairline px-4 py-2.5">
          <p className="font-mono text-[12px] text-muted-foreground" data-step-label>
            Step {STEPS[active].n} / 04
          </p>
          <p className="truncate text-[12px] font-medium">{STEPS[active].title}</p>
        </div>
        <IsoShipment stage={active} theme={theme} />
        <p className="border-t border-hairline px-4 py-2.5 font-mono text-[11px] text-muted-foreground sm:text-[12px]">{STEPS[active].chip}</p>
      </div>
    </div>
  );

  return (
    <div>
      <Eyebrow>How it works</Eyebrow>
      <h2 className="font-display max-w-[18ch] text-[36px] leading-[1.05] text-balance md:text-[48px]">From one sentence to a filing-ready pack.</h2>
      <p className="mt-4 max-w-[52ch] text-[16px] leading-7 text-muted-foreground">Keep scrolling. The machine on the {`right`} runs the same four steps your shipment goes through.</p>

      <div className="mt-8 grid gap-6 lg:mt-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        {/* phones: a compact machine pinned under the header */}
        <div className="sticky top-16 z-20 -mx-1 rounded-2xl bg-background/90 pb-2 backdrop-blur-md lg:hidden">
          <div className="mx-auto max-w-[420px]">{Machine}</div>
        </div>

        <div ref={list} className="relative pl-8 md:pl-10">
          <span className="absolute bottom-0 left-[7px] top-0 w-px bg-hairline-strong md:left-[9px]" aria-hidden />
          <motion.span
            className="absolute left-[7px] top-0 w-px origin-top bg-foreground md:left-[9px]"
            style={{ scaleY: reduce ? scrollYProgress : fill, height: "100%" }}
            aria-hidden
          />
          {STEPS.map((s, i) => {
            const on = i === active;
            const done = i < active;
            return (
              <div key={s.n} className="relative flex min-h-[34vh] flex-col justify-center py-6 lg:min-h-[52vh] lg:py-10">
                <span
                  className={cn(
                    "absolute -left-8 top-1/2 flex size-[15px] -translate-y-1/2 items-center justify-center rounded-full border bg-background transition-colors duration-300 md:-left-10 md:size-[19px]",
                    on || done ? "border-foreground" : "border-hairline-strong",
                  )}
                  aria-hidden
                >
                  <span className={cn("size-[7px] rounded-full transition-colors duration-300 md:size-[9px]", on ? "bg-[var(--good)]" : done ? "bg-foreground" : "bg-transparent")} />
                </span>
                <p className={cn("font-mono text-[12px] transition-colors duration-300", on ? "text-foreground" : "text-muted-foreground")}>{s.n}</p>
                <h3 className={cn("mt-1.5 text-[22px] font-medium tracking-[-0.015em] transition-colors duration-300 md:text-[26px]", !on && "text-muted-foreground")}>{s.title}</h3>
                <p className="mt-3 max-w-[46ch] text-[15px] leading-7 text-muted-foreground md:text-[16px]">{s.text}</p>
              </div>
            );
          })}
        </div>

        {/* desktop: pinned, vertically centred */}
        <div className="hidden lg:block">
          <div className="sticky top-[max(6rem,calc(50vh-290px))]">{Machine}</div>
        </div>
      </div>
    </div>
  );
}
