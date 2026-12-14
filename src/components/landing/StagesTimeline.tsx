"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { Heading } from "./kit";
import { useInView, useStepper } from "./stepper";

const STAGES: [string, string, string][] = [
  ["01", "Setup", "Learns your masters once."],
  ["02", "Order", "Reads the PO from the email."],
  ["03", "Pre-shipment", "Checks invoice, packing list and booking."],
  ["04", "Customs", "Sends the CHA one package. Checks what comes back."],
  ["05", "Shipment", "Watches cut-offs and LC dates."],
  ["06", "Post-shipment", "Puts RoSCTL, RoDTEP and drawback on the bill."],
  ["07", "Reporting", "Answers “what did we ship to Japan?”"],
];

/** Section 7. A rail of seven stages; the lit one shows its line in large type. Plays once in view; a click picks a stage. */
export function StagesTimeline() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const st = useStepper(STAGES.map(() => 3200), inView);
  const all = st.reduced;
  const [n, name, line] = STAGES[st.step];
  return (
    <div ref={ref}>
      <Heading title="Seven stages. One assistant beside each." />
      <ol data-testid="stages" className="relative mt-12 grid grid-cols-4 gap-y-8 md:grid-cols-7">
        <span className="absolute left-[12%] right-[12%] top-5 hidden h-px bg-hairline-strong md:block" aria-hidden />
        <span className="absolute left-[12%] top-5 hidden h-px bg-signal transition-[width] duration-500 md:block" style={{ width: `${(all ? 1 : st.step / 6) * 76}%` }} aria-hidden />
        {STAGES.map((s, i) => {
          const on = all || i <= st.step;
          return (
            <li key={s[0]} data-on={on || undefined} className="relative flex flex-col items-center text-center">
              <button type="button" onClick={() => st.go(i)} aria-label={`${s[0]} ${s[1]}`} aria-current={i === st.step ? "step" : undefined}
                className={cn("relative grid size-10 place-items-center rounded-full border bg-bg font-mono text-[13px] transition-colors duration-300", i === st.step && !all ? "border-signal bg-signal text-white" : on ? "border-signal text-signal" : "border-hairline-strong text-muted-foreground")}>{s[0]}</button>
              <span className={cn("mt-2.5 px-1 text-[14px] leading-tight transition-colors", i === st.step && !all ? "font-medium text-ink" : "text-muted-ink")}>{s[1]}</span>
            </li>
          );
        })}
      </ol>
      <article key={`${n}-${st.run}`} data-testid={`stage-card-${n}`} className="nq-rise mt-10 grid items-center gap-5 rounded-xl border border-hairline-strong bg-surface p-6 md:grid-cols-[auto_1fr] md:gap-10 md:p-9">
        <p className="font-display text-[72px] leading-none text-signal md:text-[104px]" aria-hidden>{n}</p>
        <div>
          <h3 className="text-[26px] font-medium tracking-[-0.01em] md:text-[30px]">{name}</h3>
          <p className="mt-2 max-w-[44ch] text-[17px] leading-7 text-muted-ink">{line}</p>
        </div>
      </article>
    </div>
  );
}
