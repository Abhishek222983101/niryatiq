"use client";

/* Scroll story. A signal-blue rail fills as you scroll, the diagram on the right changes state with each step.
   Stage comes from scroll progress through the list, so it never skips a step. Phones get one diagram per step. */
import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";
import { useTheme } from "next-themes";
import { IsoShipment } from "./IsoShipment";

type Step = 0 | 1 | 2 | 3;

/* The Meridian-style frame: dotted ground, signal-blue corner ticks, [ example ] tag. The machine sits inside it. */
function Stage({ step, compact }: { step: Step; compact?: boolean }) {
  const { resolvedTheme } = useTheme();
  return (
    <div className="relative border border-dashed border-hairline-strong bg-[radial-gradient(var(--hairline-strong)_1px,transparent_1px)] [background-size:14px_14px] p-2 md:p-5">
      {["left-[-1px] top-[-1px] border-l border-t", "right-[-1px] top-[-1px] border-r border-t", "bottom-[-1px] left-[-1px] border-b border-l", "bottom-[-1px] right-[-1px] border-b border-r"].map((c) => (
        <span key={c} className={cn("pointer-events-none absolute size-2.5 border-signal", c)} aria-hidden />
      ))}
      {!compact && <p className="mb-1 text-right font-mono text-[11px] text-muted-foreground">[ example ]</p>}
      <IsoShipment stage={step} theme={resolvedTheme === "dark" ? "dark" : "light"} />
    </div>
  );
}

const STEPS = [
  { n: "1", title: "Describe the shipment", text: "Product in plain words, destination, mode, FOB value and quantity. Hindi or English words both work. Add the invoice and packing list if you have them." },
  { n: "2", title: "The AI reads it", text: "Your text is screened, then matched against real tariff lines. The AI may only choose among those lines, and has to say why." },
  { n: "3", title: "The rules decide", text: "The tariff code, destination and value run through 20 versioned rules: documents, licences, carbon-tax flags, incentives and trade-deal duty." },
  { n: "4", title: "Your pack goes out", text: "Every line is stamped and cited: what to file on ICEGATE, what to claim from DGFT, what your UK buyer needs. Hand it to your forwarder in one click." },
] as const;

export function HowItWorks() {
  const [active, setActive] = useState<Step>(0);
  const list = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 62%", "end 62%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  useMotionValueEvent(scrollYProgress, "change", (v) => setActive(Math.max(0, Math.min(3, Math.floor(v * 4))) as Step));

  return (
    <div>
      <Eyebrow>How it works</Eyebrow>
      <h2 className="font-display max-w-[16ch] text-[42px] leading-[0.98] text-balance md:text-[64px]">From one sentence to a filing-ready pack.</h2>
      <p className="mt-5 max-w-[52ch] text-[16px] leading-7 text-muted-foreground md:text-[17px]">What happens when you describe a shipment, where the rules apply, and who gets the pack. Keep scrolling; the diagram follows.</p>

      <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[minmax(320px,0.62fr)_minmax(0,1.38fr)] lg:gap-12">
        <div className="lg:contents">
        <div className="sticky top-[64px] z-20 -mx-4 border-b border-hairline bg-background/95 px-4 py-2 backdrop-blur lg:hidden">
          <Stage step={active} compact />
          <p className="mt-2 text-[13px] text-muted-foreground"><span className="font-mono text-signal">{STEPS[active].n}/4</span> · {STEPS[active].title}</p>
        </div>
        <div ref={list} className="relative pl-8 md:pl-10">
          <span className="absolute bottom-0 left-[5px] top-0 w-px bg-hairline-strong md:left-[7px]" aria-hidden />
          <motion.span className="absolute left-[5px] top-0 w-px origin-top bg-signal md:left-[7px]" style={{ scaleY: reduce ? scrollYProgress : fill, height: "100%" }} aria-hidden />
          {STEPS.map((s, i) => {
            const on = i === active;
            return (
              <div key={s.n} className="relative flex min-h-[44vh] flex-col justify-center py-6 lg:min-h-[54vh] lg:py-10">
                <span className={cn("absolute -left-[31px] top-1/2 size-[11px] -translate-y-1/2 border bg-background transition-colors duration-300 md:-left-[39px]", i <= active ? "border-signal" : "border-hairline-strong", on && "bg-signal")} aria-hidden />
                <h3 className={cn("flex items-baseline gap-3 text-[22px] tracking-[-0.01em] transition-colors duration-300 md:text-[26px]", on ? "text-foreground" : "text-muted-foreground")}>
                  <span className={cn("font-mono text-[15px]", on && "text-signal")}>{s.n}</span>
                  {s.title}
                </h3>
                <p className="mt-3 max-w-[44ch] text-[15px] leading-7 text-muted-foreground md:pl-7 md:text-[16px]">{s.text}</p>
              </div>
            );
          })}
        </div>
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-[max(6rem,calc(50vh-250px))]">
            <p className="sr-only" data-step-label>Step {STEPS[active].n} of 4: {STEPS[active].title}</p>
            <Stage step={active} />
            <div className="mt-4 flex items-center gap-1.5" role="presentation">
              {STEPS.map((s, i) => (
                <span key={s.n} className="h-[3px] flex-1 bg-hairline-strong">
                  <span className={cn("block h-full bg-signal transition-[width] duration-500", i < active ? "w-full" : i === active ? "w-1/2" : "w-0")} />
                </span>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-muted-foreground"><span className="font-mono text-signal">{STEPS[active].n}/4</span> · {STEPS[active].title}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
