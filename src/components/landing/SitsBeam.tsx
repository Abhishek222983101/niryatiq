"use client";

import { useRef } from "react";
import { ArrowRight, Briefcase } from "lucide-react";
import { Mark } from "@/components/site/Mark";
import { cn } from "@/lib/utils";
import { Heading, Widget } from "./kit";
import { useInView, useStepper } from "./stepper";

/** XportPRO's seven stages, what NiryatIQ does beside each, and what comes out. Pre-shipment and customs are where it acts most. */
const STAGES = [
  { n: "01", name: "Setup", does: "Learns your buyers, products and HS codes once.", out: "Masters on record", to: "XportPRO" },
  { n: "02", name: "Order", does: "Reads the PO out of the buyer's email.", out: "Order facts, with their spot", to: "XportPRO" },
  { n: "03", name: "Pre-shipment", does: "Checks invoice, packing list and booking against each other.", out: "Findings and fixes", to: "XportPRO" },
  { n: "04", name: "Customs", does: "Sends the CHA one package and checks the checklist that comes back.", out: "Package out, checklist back", to: "CHA" },
  { n: "05", name: "Shipment", does: "Watches SI cut-off and LC dates and calls before they slip.", out: "Deadline alerts", to: "Owner" },
  { n: "06", name: "Post-shipment", does: "Puts RoDTEP, RoSCTL and drawback on the bill.", out: "Incentives to claim", to: "XportPRO" },
  { n: "07", name: "Reporting", does: "Answers “what did we ship to Japan?” from the history.", out: "Answer and its query", to: "Owner" },
];
const MAIN = [2, 3];

function Lane({ label, back }: { label: string; back?: boolean }) {
  return (
    <div className="flex items-center justify-center gap-2 md:mx-3 md:flex-1 md:flex-col" aria-hidden>
      <span className="font-mono text-[11.5px] text-muted-foreground">{label}</span>
      <div className="relative h-8 w-px bg-hairline-strong md:h-px md:w-full">
        <span className={cn("absolute -left-[3px] -top-[3px] hidden size-[7px] rounded-full bg-signal md:block", back ? "nq-packet-back" : "nq-packet")} />
      </div>
    </div>
  );
}

/** Section 6. Pick a stage (or let it play): the middle says what NiryatIQ does there, the right says what comes out and to whom. */
export function SitsBeam() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, 0.3);
  const st = useStepper(STAGES.map((_, i) => (MAIN.includes(i) ? 4200 : 3000)), inView);
  const cur = STAGES[st.step];
  return (
    <div ref={ref}>
      <Heading title="Inside XportPRO. Beside every stage." lead="XportPRO runs the shipment from order to reporting. NiryatIQ sits beside each stage, reads what arrives and passes structured data on, never a PDF." />
      <div className="mt-10" onMouseEnter={() => st.setPaused(true)} onMouseLeave={() => st.setPaused(false)}>
        <Widget label="where it sits">
          <div data-testid="sits" className="flex flex-col gap-5 px-4 pb-6 pt-10 md:flex-row md:items-center md:gap-0 md:px-7 md:pb-8">
            <div className="min-w-0 md:w-[230px] md:shrink-0">
              <p className="mb-2 font-mono text-[12px] text-muted-foreground">XportPRO stages</p>
              <ol data-testid="stages" className="grid grid-cols-2 gap-1.5 md:grid-cols-1">
                {STAGES.map((s, i) => {
                  const on = i === st.step;
                  return (
                    <li key={s.n} data-on={st.reduced || i <= st.step || undefined}>
                      <button type="button" onClick={() => st.go(i)} onMouseEnter={() => st.go(i)} onFocus={() => st.go(i)} aria-current={on ? "step" : undefined}
                        className={cn("flex w-full items-center gap-2.5 rounded-[6px] border px-3 py-2 text-left text-[14.5px] transition-colors duration-300", on ? "border-signal/70 bg-brand-soft text-ink" : "border-hairline text-muted-ink hover:border-hairline-strong hover:text-ink")}>
                        <span className={cn("font-mono text-[11.5px]", on ? "text-signal" : "text-muted-foreground")}>{s.n}</span>{s.name}
                        {MAIN.includes(i) && <span className="ml-auto size-1.5 rounded-full bg-signal/70" title="where it acts most" aria-hidden />}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
            <Lane label="papers" />
            <div key={cur.n} data-testid={`stage-card-${cur.n}`} className="nq-rise mx-auto flex min-h-[188px] w-full max-w-[260px] shrink-0 flex-col justify-center gap-2 self-center rounded-[12px] border-2 border-ink bg-surface px-5 py-5 md:w-[250px]">
              <span className="flex items-center gap-2"><Mark className="size-6" /><b className="text-[16px] font-semibold">NiryatIQ</b><span className="ml-auto font-mono text-[11.5px] text-signal">{cur.n}</span></span>
              <p className="text-[15px] leading-6">{cur.does}</p>
            </div>
            <Lane label={cur.to === "CHA" ? "package" : "data"} back={cur.to === "CHA"} />
            <div className="min-w-0 md:w-[230px] md:shrink-0">
              <p className="mb-2 font-mono text-[12px] text-muted-foreground">comes out</p>
              <div key={cur.n} className="nq-rise rounded-[10px] border border-hairline-strong bg-surface px-4 py-4">
                <p className="text-[16px] font-medium">{cur.out}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[13.5px] text-muted-ink"><ArrowRight className="size-3.5" aria-hidden />to {cur.to}</p>
              </div>
              <div className={cn("mt-2 flex items-center gap-3 rounded-[10px] border px-4 py-3 transition-colors duration-300", cur.to === "CHA" ? "border-signal/60" : "border-hairline")}>
                <Briefcase className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.6} aria-hidden />
                <div className="min-w-0"><p className="text-[14.5px] font-medium">Kumar Clearing</p><p className="text-[12.5px] text-muted-ink">the CHA, on their own tools</p></div>
              </div>
            </div>
          </div>
        </Widget>
      </div>
      <dl className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
        {[["Beside, not instead", "XportPRO and the broker keep their tools. Nothing to migrate."], ["Most work before customs", "Pre-shipment and customs are where mistakes cost the most."], ["A package, not a PDF", "The CHA gets structured data. What comes back is checked field by field."]].map(([t, d]) => (
          <div key={t} className="border-t border-ink/70 pt-4"><dt className="text-[17px] font-medium">{t}</dt><dd className="mt-1.5 text-[15px] leading-6 text-muted-ink">{d}</dd></div>
        ))}
      </dl>
    </div>
  );
}
