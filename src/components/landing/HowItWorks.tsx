"use client";

/* Scroll story: the isometric machine stays pinned while the four steps scroll past.
   Each step that reaches the middle of the screen moves the machine to its stage, so a visitor who only scrolls
   still sees the whole flow. */
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";
import { IsoShipment } from "./IsoShipment";

const STEPS = [
  { n: "01", title: "Describe the shipment", text: "Product in plain words, destination, mode, FOB value and quantity. Hindi or English words both work. Add the invoice and packing list if you have them.", chip: "100% cotton knitted t-shirts → United Kingdom · ₹12,00,000" },
  { n: "02", title: "The AI reads it", text: "Your text is screened, then matched against real tariff lines. The AI may only choose among those lines and has to say why.", chip: "18 tariff lines searched · prompt-injection screen passed" },
  { n: "03", title: "The rules decide", text: "The tariff code, destination and value run through 20 versioned rules: documents, licences, carbon-tax flags, incentives and trade-deal duty.", chip: "6109.10.00 · 98% sure · 20 rules evaluated" },
  { n: "04", title: "Your pack goes out", text: "A readiness pack with every line stamped and cited: what to file on ICEGATE, what to claim from DGFT, what your UK buyer needs. Hand it to your forwarder in one click.", chip: "12 documents · ₹97,800 to claim · UK duty 12% → 0%" },
];

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div>
      <Eyebrow>How it works</Eyebrow>
      <h2 className="font-display max-w-[18ch] text-[36px] leading-[1.05] text-balance md:text-[48px]">From one sentence to a filing-ready pack.</h2>
      <div className="mt-6 grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
        <div className="order-2 lg:order-1">
          <div className="sticky top-16 z-20 -mx-1 mb-2 rounded-2xl border border-hairline bg-background/90 p-2 backdrop-blur-md lg:hidden">
            <div className="mb-1 flex items-center justify-between px-1">
              <p className="font-mono text-[11px] text-muted-foreground">Step {STEPS[active].n} / 04 · {STEPS[active].title}</p>
            </div>
            <div className="mx-auto max-w-[340px]">
              <IsoShipment stage={active as 0 | 1 | 2 | 3} theme={resolvedTheme === "dark" ? "dark" : "light"} />
            </div>
          </div>
          {STEPS.map((s, i) => (
            <div
              key={s.n}
              ref={(el) => {
                refs.current[i] = el;
              }}
              data-i={i}
              className="flex min-h-[38vh] flex-col justify-center py-8 lg:min-h-[62vh] lg:py-10"
            >
              <div className={cn("border-l-2 pl-6 transition-colors duration-500", active === i ? "border-foreground" : "border-hairline")}>
                <p className={cn("font-mono text-[13px] transition-colors duration-500", active === i ? "text-foreground" : "text-muted-foreground")}>{s.n}</p>
                <h3 className={cn("mt-2 text-[24px] font-medium tracking-[-0.015em] transition-colors duration-500", active !== i && "text-muted-foreground")}>{s.title}</h3>
                <p className="mt-3 max-w-[44ch] text-[16px] leading-7 text-muted-foreground">{s.text}</p>
                <p className="mt-5 inline-flex rounded-lg border border-hairline bg-surface px-3 py-2 font-mono text-[12px] text-muted-foreground">{s.chip}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="order-1 hidden lg:order-2 lg:block">
          <div className="sticky top-20 z-10 rounded-3xl border border-hairline bg-surface/70 p-4 backdrop-blur-sm md:p-6 lg:top-28">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="font-mono text-[12px] text-muted-foreground">Step {STEPS[active].n} / 04</p>
              <div className="flex gap-1.5" aria-hidden>
                {STEPS.map((s, i) => (
                  <span key={s.n} className={cn("h-1 rounded-full transition-all duration-500", i === active ? "w-6 bg-foreground" : i < active ? "w-3 bg-foreground/40" : "w-3 bg-hairline-strong")} />
                ))}
              </div>
            </div>
            <IsoShipment stage={active as 0 | 1 | 2 | 3} theme={resolvedTheme === "dark" ? "dark" : "light"} />
          </div>
        </div>
      </div>
    </div>
  );
}
