import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";

export type HowToStep = { title: string; do: string; see: string; href?: string; cta?: string };

/** "Try it" steps: exactly what to click and what you should see. Written for judges and first-time users. */
export function HowTo({ eyebrow = "Try it yourself", title, intro, steps, compact = false, className }: { eyebrow?: string; title: string; intro?: string; steps: HowToStep[]; compact?: boolean; className?: string }) {
  return (
    <div className={className} data-howto>
      {!compact && (
        <>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="font-display max-w-[18ch] text-[40px] leading-[0.98] text-balance md:text-[56px]">{title}</h2>
          {intro && <p className="mt-4 max-w-[54ch] text-[16px] leading-7 text-muted-foreground">{intro}</p>}
        </>
      )}
      {compact && <p className="mb-3 text-[14px] font-medium">{title}</p>}
      <ol className={cn("relative grid", compact ? "gap-4" : "mt-10 gap-6 md:grid-cols-3 md:gap-0")}>
        {steps.map((s, i) => (
          <li key={s.title} className={cn("relative", !compact && "border-t border-hairline-strong pt-6 md:pr-8", compact && "border-l border-hairline-strong pl-4")}>
            {!compact && <span className="absolute -top-[3px] left-0 h-[5px] w-10 bg-signal" aria-hidden />}
            <p className="font-mono text-[12px] text-signal">Step {i + 1}</p>
            <p className={cn("mt-1.5 font-medium", compact ? "text-[14px]" : "text-[18px]")}>{s.title}</p>
            <p className={cn("mt-1.5 leading-6 text-muted-foreground", compact ? "text-[13px]" : "text-[15px]")}>{s.do}</p>
            <p className={cn("mt-2.5 leading-5", compact ? "text-[12px]" : "text-[13px]")}>
              <span className="font-mono text-[var(--good)]">You should see </span>
              <span className="text-muted-foreground">{s.see}</span>
            </p>
            {s.href && (
              <Link href={s.href} className="mt-3 inline-flex items-center gap-1.5 text-[14px] underline decoration-hairline-strong underline-offset-4 hover:decoration-foreground">
                {s.cta ?? "Open"} <ArrowRight className="size-3.5" strokeWidth={1.75} />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
