import Link from "next/link";
import { ArrowUpRight, Check, CircleDashed, X } from "lucide-react";
import { REPO } from "@/components/site/nav";
import { P } from "@/components/site/Proof";
import type { Coverage } from "@/lib/ui/reports";
import { cn } from "@/lib/utils";

/**
 * /proof#coverage. Every line of PS 2 with what we built, where to see it live and the tests that prove it, read from
 * evals/reports/ps-coverage.json (written by `pnpm eval:coverage`, which runs those tests). Statuses come from the file:
 * "Proven" = tests pass and the feature is signed off; "Tested" = tests pass, sign-off pending (the note says what is left).
 */
const STATUS = {
  proven: { label: "Proven", cls: "border-good/40 bg-good-soft text-good", Icon: Check },
  tested: { label: "Tested · sign-off pending", cls: "border-warn/40 bg-warn-soft text-warn", Icon: CircleDashed },
  failing: { label: "Failing", cls: "border-risk/40 bg-risk-soft text-risk", Icon: X },
} as const;

export function PsCoverage({ c }: { c: Coverage }) {
  const t = c.totals;
  const groups = [
    { id: "outputs", title: "The seven expected outputs", lead: "What the statement asks the solution to produce." },
    { id: "problem", title: "The problem, phrase by phrase", lead: "The words of the brief that set what “done” means." },
  ] as const;
  return (
    <div data-testid="ps-coverage">
      <dl className="grid gap-px overflow-hidden rounded-[14px] border border-hairline bg-hairline sm:grid-cols-3">
        {[
          { k: "proven", v: t.proven, label: <>lines of the statement proven, of <P k="coverage.totals.lines" raw={t.lines}>{t.lines}</P></> },
          { k: "testsPassed", v: t.testsPassed, label: <>tests passed in <P k="coverage.totals.testFiles" raw={t.testFiles}>{t.testFiles}</P> files</> },
          { k: "failing", v: t.failing, label: <>lines with a failing test</> },
        ].map((s) => (
          <div key={s.k} className="bg-surface px-6 py-6">
            <dt className="sr-only">{s.k}</dt>
            <dd><P k={`coverage.totals.${s.k}`} raw={s.v} className="font-display text-[56px] leading-none">{s.v}</P></dd>
            <dd className="mt-2 text-[15px] text-muted-ink">{s.label}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[13px] text-muted-ink">Written by <code className="font-mono text-[12.5px]">{c.command}</code> on {new Date(c.generatedAt ?? Date.now()).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} IST. Mapping: {c.source}.</p>

      {groups.map((g) => (
        <section key={g.id} className="mt-12" aria-labelledby={`cov-${g.id}`}>
          <h3 id={`cov-${g.id}`} className="text-[22px] font-medium tracking-[-0.01em]">{g.title}</h3>
          <p className="mt-1 text-[15px] text-muted-ink">{g.lead}</p>
          <ol className="mt-5 grid gap-3">
            {c.lines.map((l, i) => l.group !== g.id ? null : (
              <li key={l.id} data-testid={`cov-${l.id}`} data-status={l.status} className="grid gap-x-6 gap-y-3 rounded-[12px] border border-hairline bg-surface p-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_220px]">
                <div className="min-w-0">
                  <p className="font-mono text-[12px] text-signal">{l.id}</p>
                  <p className="mt-1 font-display text-[22px] leading-[1.15]">“{l.ps}”</p>
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] leading-6">{l.built}</p>
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[12px] text-muted-ink">
                    {l.tests.map((f) => (
                      <a key={f.file} href={`${REPO}/blob/main/${f.file}`} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center hover:text-ink hover:underline">{f.file.replace("tests/unit/", "")}</a>
                    ))}
                    {l.e2e.map((f) => (
                      <a key={f} href={`${REPO}/blob/main/${f}`} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center hover:text-ink hover:underline">e2e/{f.replace("tests/e2e/", "")}</a>
                    ))}
                  </p>
                  {l.note && <p className="mt-2 text-[13px] leading-5 text-muted-ink">{l.note}</p>}
                </div>
                <div className="flex flex-col items-start gap-2 md:items-end">
                  {(() => { const s = STATUS[l.status]; return <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] font-medium", s.cls)}><s.Icon className="size-3.5" aria-hidden />{s.label}</span>; })()}
                  {l.tests.length > 0 && <span className="text-[13px] text-muted-ink"><P k={`coverage.lines.${i}.passed`} raw={l.passed}>{l.passed}</P> tests pass</span>}
                  <Link href={l.see} className="inline-flex h-9 items-center gap-1 text-[14px] font-medium text-signal hover:underline">See it live <ArrowUpRight className="size-3.5" aria-hidden /></Link>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
