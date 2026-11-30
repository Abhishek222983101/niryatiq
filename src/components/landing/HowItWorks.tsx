"use client";

/* Adapted from 21st.dev "Feature Showcase" (ruixen.ui): steps on the left drive the product view on the right,
   auto-advancing with a progress rail. Real screenshots of the app, captured by tools/shoot-product.mjs. */
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Safari } from "@/components/ui/safari";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";

const STEPS = [
  { id: "describe", n: "01", title: "Describe the shipment", text: "Product in plain words, destination, mode, FOB value and quantity. Hindi or English words both work.", img: "/shots/describe.png", url: "niryatiq.app/start" },
  { id: "classify", n: "02", title: "Get the tariff code", text: "The AI picks an 8-digit code from real tariff lines only, shows how sure it is and why. Unsure? It asks one question.", img: "/shots/classify.png", url: "niryatiq.app/start" },
  { id: "pack", n: "03", title: "Read your readiness pack", text: "Documents, licences, carbon-tax flags, ₹ incentives and trade-deal duty, each line stamped and linked to its source.", img: "/shots/pack.png", url: "niryatiq.app/ship/ramesh" },
  { id: "track", n: "04", title: "Track every shipment", text: "Tick documents as you collect them and hand the pack to your forwarder in one click.", img: "/shots/shipments.png", url: "niryatiq.app/shipments" },
];
const DWELL = 5200;

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (paused || reduce) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % STEPS.length), DWELL);
    return () => clearTimeout(t);
  }, [active, paused, reduce]);

  const step = STEPS[active];
  return (
    <div className="grid gap-12 lg:grid-cols-[0.9fr_1.4fr] lg:gap-14" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div>
        <Eyebrow>How it works</Eyebrow>
        <h2 className="font-display text-[36px] leading-[1.05] text-balance md:text-[48px]">From one sentence to a filing-ready checklist.</h2>
        <div className="mt-5 flex flex-wrap gap-2">
          {["Under a minute", "No sign-up", "Every line cited"].map((c) => (
            <span key={c} className="rounded-full border border-hairline bg-surface px-3 py-1 text-[13px] text-muted-foreground">
              {c}
            </span>
          ))}
        </div>
        <div className="mt-10 grid gap-1" role="tablist" aria-label="Steps">
          {STEPS.map((s, i) => {
            const on = i === active;
            return (
                <button
                  key={s.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActive(i)}
                  className={cn(
                    "relative w-full overflow-hidden rounded-xl border px-4 py-4 text-left transition-colors duration-200",
                    on ? "border-hairline-strong bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.05)]" : "border-transparent hover:bg-surface/60",
                  )}
                >
                  <div className="flex items-baseline gap-3">
                    <span className={cn("font-mono text-[12px]", on ? "text-foreground" : "text-muted-foreground")}>{s.n}</span>
                    <span className={cn("text-[16px] font-medium", !on && "text-muted-foreground")}>{s.title}</span>
                  </div>
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.p
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden pl-8 text-[14px] leading-6 text-muted-foreground"
                      >
                        <span className="block pt-1.5">{s.text}</span>
                      </motion.p>
                    )}
                  </AnimatePresence>
                  {on && !reduce && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-hairline">
                      <motion.span
                        key={`${s.id}-${paused}`}
                        className="block h-full bg-foreground"
                        initial={{ width: "0%" }}
                        animate={{ width: paused ? "0%" : "100%" }}
                        transition={{ duration: paused ? 0 : DWELL / 1000, ease: "linear" }}
                      />
                    </span>
                  )}
                </button>
            );
          })}
        </div>
      </div>
      <div className="relative">
        <div className="absolute -inset-4 -z-10 rounded-[28px] border border-hairline bg-surface-2/50" aria-hidden />
        <div className="relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={step.id}
              initial={reduce ? false : { opacity: 0, y: 8, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <Safari url={step.url} imageSrc={step.img} className="h-auto w-full drop-shadow-[0_24px_48px_rgb(0_0_0/0.12)]" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
