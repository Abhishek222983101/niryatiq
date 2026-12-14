"use client";

/* "How it works", driven by scrolling. A rail fills as you scroll the four steps; the diagram beside it moves to the
   matching state. The step comes from scroll progress through the list, so it never skips one. A click on a step scrolls
   to it. Phones get one diagram per step, mounted when that step scrolls into view so its entrance is seen. */
import { useCallback, useRef, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { CornerFrame } from "@/components/ui/CornerFrame";
import { cn } from "@/lib/utils";
import { FlowPanel, type FlowStep } from "./FlowPanel";

const STEPS = [
  { id: "read", title: "It reads every paper as it is", text: "A buyer's email, a PDF invoice, an Excel packing list, a phone photo of the supplier's bill. Each value keeps the cell or line it came from." },
  { id: "check", title: "It checks every fact against every paper", text: "Quantity, weight, HS code, price and parties, across all of them. Rules decide, not a model. SHP-118 has five blockers." },
  { id: "fix", title: "You accept the fix", text: "Open a red cell and both papers sit side by side, with the reason. Accept 1,840 kg and the record updates; every rule re-runs at once." },
  { id: "send", title: "It writes the pack and hands it off", text: "Nothing blocks, so it writes the invoice, packing list and shipping instructions from one record. The owner approves on a phone call, and the CHA gets one package." },
] as const;

function WhenSeen({ children, className }: { children: React.ReactNode; className?: string }) {
  const [seen, setSeen] = useState(false);
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: "0px 0px -20% 0px" });
    io.observe(node);
  }, []);
  return <div ref={ref} className={className}>{seen ? children : null}</div>;
}

export function HowStory() {
  const [active, setActive] = useState<FlowStep>(0);
  const list = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 62%", "end 62%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  useMotionValueEvent(scrollYProgress, "change", (v) => setActive(Math.max(0, Math.min(3, Math.floor(v * 4))) as FlowStep));

  const go = (i: number) => {
    const el = list.current?.children[i + 2] as HTMLElement | undefined; // the two rail spans come first
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.62 + el.offsetHeight * 0.5;
    window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
    setActive(i as FlowStep);
  };

  return (
    <div>
      <h2 className="h-lg max-w-[15ch] text-balance">From a messy inbox to a clean hand-off.</h2>
      <p className="lead mt-5 max-w-[52ch]">One shipment, four steps. Keep scrolling and the diagram follows.</p>

      <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[minmax(300px,0.62fr)_minmax(0,1.38fr)] lg:gap-12">
        <div ref={list} className="relative pl-8 md:pl-10" data-testid="story-steps" data-active={STEPS[active].id}>
          <span className="absolute bottom-0 left-[5px] top-0 w-px bg-hairline-strong md:left-[7px]" aria-hidden />
          <motion.span className="absolute left-[5px] top-0 w-px origin-top bg-signal md:left-[7px]" style={{ scaleY: reduce ? scrollYProgress : fill, height: "100%" }} aria-hidden />
          {STEPS.map((s, i) => {
            const on = i === active;
            return (
              <div key={s.id} data-testid={`story-step-${s.id}`} data-on={on || undefined} className="relative flex min-h-[38vh] flex-col justify-center py-6 lg:min-h-[52vh] lg:py-10">
                <span className={cn("absolute -left-[31px] top-1/2 size-[11px] -translate-y-1/2 rounded-full border bg-bg transition-colors duration-300 md:-left-[39px]", i <= active ? "border-signal" : "border-hairline-strong", on && "bg-signal")} aria-hidden />
                <button type="button" onClick={() => go(i)} data-testid={`story-tab-${s.id}`} aria-current={on ? "step" : undefined}
                  className={cn("flex items-baseline gap-3 text-left text-[22px] leading-tight tracking-[-0.01em] transition-colors duration-300 md:text-[26px]", on ? "text-ink" : "text-muted-foreground hover:text-ink")}>
                  <span className={cn("font-mono text-[15px]", on && "text-signal")}>{i + 1}</span>
                  {s.title}
                </button>
                <p className="mt-3 max-w-[42ch] text-[15px] leading-7 text-muted-ink md:pl-7 md:text-[16px]">{s.text}</p>
                <div className="-ml-8 mt-6 lg:hidden">
                  <WhenSeen className="min-h-[520px]">
                    <CornerFrame label="example" className="border border-hairline p-3"><FlowPanel step={i as FlowStep} /></CornerFrame>
                  </WhenSeen>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-[max(6rem,calc(50vh-280px))]">
            <p className="sr-only" aria-live="polite">Step {active + 1} of 4: {STEPS[active].title}</p>
            <CornerFrame label="example · SHP-118" className="border border-hairline p-4"><FlowPanel step={active} /></CornerFrame>
            <div className="mt-4 flex items-center gap-1.5" role="presentation">
              {STEPS.map((s, i) => (
                <span key={s.id} className="h-[3px] flex-1 bg-hairline-strong">
                  <span className={cn("block h-full bg-signal transition-[width] duration-500", i < active ? "w-full" : i === active ? "w-1/2" : "w-0")} />
                </span>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-muted-foreground"><span className="font-mono text-signal">{active + 1}/4</span> · {STEPS[active].title}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
