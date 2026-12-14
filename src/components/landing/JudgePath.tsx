import Link from "next/link";
import { GlowingEffect } from "@/components/ui/glowing-effect";
import { ArrowRight } from "lucide-react";
import { btn } from "@/components/kit/btn";
import { cn } from "@/lib/utils";
import { Heading } from "./kit";

/** Section 11. Six stops in the order a judge walks them. Each says what to do and what you should see, so nobody guesses. */
const STEPS = [
  { id: "open", title: "Open SHP-118", act: "The hero shipment on the live desk.", see: "No-Go, five blockers and the next cut-off.", href: "/app/s/SHP-118", cta: "Open it" },
  { id: "cell", title: "Click a red cell", act: "In the matrix, the packing list's gross weight.", see: "the sheet it came from, with cell H14 marked.", href: "/app/s/SHP-118?tab=matrix", cta: "Open the matrix" },
  { id: "fix", title: "Accept a fix", act: "In Findings, accept 1,840 kg on WGT-002.", see: "the cell turn green, one blocker fewer, and an undo.", href: "/app/s/SHP-118?tab=findings", cta: "Open the findings" },
  { id: "pack", title: "Generate the pack", act: "Decide the rest, then open the pack.", see: "invoice, packing list and SI written from one record.", href: "/app/s/SHP-118/pack", cta: "Open the pack" },
  { id: "ask", title: "Ask about Japan", act: "“What did we ship to Japan last year?”", see: "the shipments, and the exact query that found them.", href: "/app/ask", cta: "Open Ask" },
  { id: "proof", title: "Check the numbers", act: "Every figure on this page has a source.", see: "the report file and the command behind each one.", href: "/proof", cta: "Open Proof" },
];

export function JudgePath() {
  return (
    <div>
      <Heading title="Try it in two minutes." lead="No sign-up. Six stops, each with what you should see." />
      <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="judge-path">
        {STEPS.map((s, i) => (
          <li key={s.id}>
            <article data-testid={`judge-card-${s.id}`} className="group relative flex h-full flex-col rounded-[14px] border border-hairline bg-surface p-6 transition-colors hover:bg-surface-2/40">
              <GlowingEffect />
              <p className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-full bg-brand-soft font-mono text-[13px] font-medium text-signal">{i + 1}</span><span className="h-px flex-1 bg-hairline" aria-hidden /></p>
              <h3 className="mt-4 text-[19px] font-medium tracking-[-0.01em]">{s.title}</h3>
              <p className="mt-1.5 text-[15px] leading-6 text-muted-ink">{s.act}</p>
              <p className="mt-3 text-[14.5px] leading-6"><span className="font-mono text-[12.5px] text-v-match">You should see</span> {s.see}</p>
              <Link href={s.href} className="mt-auto inline-flex w-fit items-center gap-1.5 pt-4 text-[14.5px] font-medium text-ink underline decoration-hairline-strong underline-offset-[6px] transition-colors hover:decoration-ink">
                {s.cta}<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </article>
          </li>
        ))}
      </ol>
      <div className="mt-12 flex flex-col items-start gap-4 border-t border-hairline pt-8 sm:flex-row sm:items-center">
        <Link href="/app?tour=1" data-testid="start-tour" className={cn(btn.primary, "h-12 shrink-0 px-7 text-[15px] md:h-12")}>Start the judge tour <ArrowRight className="size-4" aria-hidden /></Link>
        <p className="text-[14.5px] text-muted-ink">Or let the tour walk you through the same six stops, about two minutes.</p>
      </div>
    </div>
  );
}
