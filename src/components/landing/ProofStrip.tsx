"use client";

import Link from "next/link";
import { NumberTicker } from "@/components/ui/number-ticker";
import { useReducedMotion } from "@/lib/ui/live";
import type { ProofStat } from "@/lib/ui/reports";
import { Heading } from "./kit";

/** Section 8. Four measured numbers in one ruled strip, each read from a report file (check:proof compares them). Pending shows no figure. */
export function ProofStrip({ stats, coverage }: { stats: ProofStat[]; coverage?: { lines: number; proven: number; testsPassed: number; testFiles: number } | null }) {
  const reduced = useReducedMotion();
  return (
    <div>
      <Heading title="Measured, not claimed." lead="Every number is read from a report file written by a command you can run." />
      <dl className="mt-10 grid divide-y divide-hairline-strong border-y border-hairline-strong sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4" data-testid="proof-strip">
        {stats.map((s) => {
          const key = s.key.split(".")[0];
          return (
            <div key={s.key} className="flex flex-col px-0 py-6 sm:px-6 sm:first:pl-0 lg:py-8">
              <dt className="flex items-center justify-between gap-3 font-mono text-[12px] text-muted-ink">{s.label}<span className={s.value ? "inline-flex items-center gap-1 text-signal" : "text-muted-foreground"}><span className={s.value ? "size-1.5 rounded-full bg-signal" : "size-1.5 rounded-full border border-muted-foreground"} aria-hidden />{s.value ? "measured" : "pending"}</span></dt>
              <dd className="mt-4">
                {s.value && s.ticker ? (
                  <span data-proof={s.key} data-proof-raw={s.raw ?? ""} data-testid={`proof-stat-${key}`} data-status="final" className="font-display block text-[56px] leading-none tracking-[-0.01em] tabular md:text-[68px]"><span className="sr-only">{s.value}</span><span aria-hidden>{reduced ? s.value : <><NumberTicker value={s.ticker.n} decimalPlaces={s.ticker.decimals} />{s.ticker.suffix}</>}</span></span>
                ) : (
                  <span data-testid={`proof-stat-${key}`} data-status="pending" className="block"><span className="font-mono text-[28px] leading-none tracking-[0.12em] text-hairline-strong" aria-hidden>░░░░░░</span><span className="sr-only">pending</span></span>
                )}
                <p className="mt-3 text-[13.5px] leading-5 text-muted-ink">{s.value ? s.how : "Not measured yet."} <Link href="/proof#how" className="text-signal underline underline-offset-2">How measured</Link></p>
                {!s.value && <p className="mt-1.5 font-mono text-[11.5px] text-muted-foreground">{s.command}</p>}
              </dd>
            </div>
          );
        })}
      </dl>
      {coverage && (
        <Link href="/proof#coverage" data-testid="proof-coverage" className="group mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-hairline bg-surface px-5 py-4 transition-colors hover:border-ink/40">
          <span className="text-[16px]">
            <span className="font-medium">Problem statement coverage:</span>{" "}
            <span data-proof="coverage.totals.proven" data-proof-raw={String(coverage.proven)} className="tabular font-semibold">{coverage.proven}</span> of{" "}
            <span data-proof="coverage.totals.lines" data-proof-raw={String(coverage.lines)} className="tabular">{coverage.lines}</span> lines proven,{" "}
            <span data-proof="coverage.totals.testsPassed" data-proof-raw={String(coverage.testsPassed)} className="tabular">{coverage.testsPassed}</span> tests passing.
          </span>
          <span className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-signal">Every line, with its tests <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span></span>
        </Link>
      )}
    </div>
  );
}
