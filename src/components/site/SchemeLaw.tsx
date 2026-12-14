import { ArrowUpRight } from "lucide-react";
import { SCHEME_EXAMPLES, SCHEME_LIMITS, SCHEME_STEPS } from "@/content/scheme-law";
import { Table } from "./Proof";

/** /proof#schemes: how the Customs desk decides a scheme, each step with the official text it rests on. */
export function SchemeLaw() {
  return (
    <div className="space-y-10" data-testid="scheme-law">
      <ol className="grid gap-4">
        {SCHEME_STEPS.map((s) => (
          <li key={s.n} className="grid gap-5 rounded-[10px] border border-hairline bg-surface p-5 md:grid-cols-[1fr_minmax(0,0.9fr)] md:p-6" data-testid={`scheme-step-${s.n}`}>
            <div>
              <p className="font-mono text-[12.5px] text-muted-foreground">STEP {s.n}{s.checks.length > 0 && <span className="ml-2 text-ink">{s.checks.join(" · ")}</span>}</p>
              <h3 className="mt-1 text-[18px] font-medium tracking-[-0.01em]">{s.title}</h3>
              <p className="mt-3 text-[14.5px] leading-6"><span className="font-medium">The rule. </span>{s.rule}</p>
              <p className="mt-2 text-[14.5px] leading-6 text-muted-ink"><span className="font-medium text-ink">What NiryatIQ does. </span>{s.does}</p>
            </div>
            <div>
              <p className="mb-2 text-[12.5px] text-muted-foreground">Official source</p>
              <ul className="grid gap-2">
                {s.law.map((l) => (
                  <li key={l.href}>
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-2.5 rounded-[8px] border border-hairline bg-surface-2/40 px-3.5 py-2.5 text-[13.5px] leading-5 hover:border-hairline-strong hover:bg-surface-2">
                      <span className="mt-px shrink-0 rounded-[4px] border border-hairline px-1.5 font-mono text-[11px] text-muted-foreground">{l.kind}</span>
                      <span className="flex-1">{l.label}</span>
                      <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground group-hover:text-ink" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 text-[15px] font-medium">The three sample shipments</h3>
          <Table caption="Which scheme each sample shipment claims" head={["Shipment", "HS code", "Chapter", "Claims"]} rows={SCHEME_EXAMPLES.map((e) => [<span key="s"><span className="font-mono text-[12.5px]">{e.ship}</span> <span className="text-muted-ink">{e.goods}</span></span>, e.hs, e.chapter, e.claims])} />
        </div>
        <div>
          <h3 className="mb-3 text-[15px] font-medium">What this build does not do yet</h3>
          <ul className="grid gap-2 text-[13.5px] leading-6 text-muted-ink">{SCHEME_LIMITS.map((t) => <li key={t} className="rounded-[8px] border border-hairline bg-surface px-3.5 py-2">{t}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}
