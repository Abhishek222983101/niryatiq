"use client";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { charDiff } from "@/lib/ui/diff";
import { docName, factLabel } from "@/lib/ui/facts";
import { fmtFact } from "@/lib/ui/fact-format";
import type { Finding, Matrix } from "@/lib/ui/types";
import { VerdictGlyph } from "./Verdict";

function Diff({ from, to }: { from: string; to: string }) {
  const d = useMemo(() => charDiff(from, to), [from, to]);
  return (
    <span className="font-mono text-[14px]">
      <span className="text-muted-ink" aria-label={`now ${from}`}>{d.from.map((s, i) => s.changed ? <del key={i} className="rounded-[2px] bg-v-mismatch-soft px-px text-v-mismatch decoration-v-mismatch/60">{s.t}</del> : <span key={i}>{s.t}</span>)}</span>
      <ArrowRight className="mx-2 inline size-3.5 text-muted-foreground" aria-hidden />
      <span aria-label={`proposed ${to}`}>{d.to.map((s, i) => s.changed ? <ins key={i} className="rounded-[2px] bg-v-match-soft px-px font-semibold text-v-match no-underline">{s.t}</ins> : <span key={i} className="font-medium">{s.t}</span>)}</span>
    </span>
  );
}

/** Side by side: what each document says, grouped by value, and the one value we propose with the document that settles it (after 21st "Diff viewer"). */
export function Resolver({ f, m }: { f: Finding; m: Matrix | undefined }) {
  const ccy = (m?.truth["totals.currency"]?.value as string | undefined) ?? "USD";
  const s = f.suggestion;
  return (
    <div className="space-y-3" data-testid={`resolver-${f.ruleId}`}>
      {f.factKeys.map((k) => {
        const cells = Object.entries(m?.cells[k] ?? {}).filter(([, c]) => c.verdict !== "unavailable");
        const groups = new Map<string, { raw: string; verdict: string; docs: string[] }>();
        for (const [docId, c] of cells) {
          const label = fmtFact(k, c.value, ccy) || c.raw;
          const doc = m?.documents.find((d) => d.id === docId);
          const g = groups.get(label) ?? { raw: label, verdict: c.verdict, docs: [] };
          g.docs.push(doc ? doc.docType : docId);
          if (c.verdict === "mismatch") g.verdict = "mismatch";
          groups.set(label, g);
        }
        const proposed = s ? fmtFact(k, k === s.factKey || f.factKeys.length > 1 ? s.proposed : undefined, ccy) : "";
        const wrong = [...groups.values()].filter((g) => g.verdict === "mismatch" || g.verdict === "close");
        return (
          <div key={k} className="rounded-[8px] border border-hairline bg-surface-2/50 p-3">
            {f.factKeys.length > 1 && <p className="mb-2 text-[12.5px] font-medium text-muted-ink">{factLabel(k)}</p>}
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
              <div>
                <p className="mb-1.5 text-[12px] text-muted-foreground">Documents say</p>
                <ul className="space-y-1">
                  {[...groups.values()].map((g) => (
                    <li key={g.raw} className="flex flex-wrap items-baseline gap-x-2 text-[13.5px]">
                      <VerdictGlyph v={g.verdict as "match"} className="translate-y-[1px]" />
                      <span className={cn("font-mono text-[13px]", g.verdict === "mismatch" && "font-semibold text-v-mismatch")}>{g.raw}</span>
                      <span className="text-[12px] text-muted-foreground">{g.docs.join(", ")}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <ArrowRight className="hidden size-4 self-center text-muted-foreground sm:block" aria-hidden />
              <div>
                <p className="mb-1.5 text-[12px] text-muted-foreground">Proposed for the truth record</p>
                {s && proposed ? (
                  <>
                    <p data-testid={`proposed-${f.ruleId}`} className="font-mono text-[15px] font-semibold">{proposed}</p>
                    {wrong[0] && wrong[0].raw !== proposed && <p className="mt-1"><Diff from={wrong[0].raw} to={proposed} /></p>}
                    <p className="mt-1.5 text-[12px] text-muted-foreground">Settled by {docName(s.authority.docType)}</p>
                  </>
                ) : <p className="text-[13px] text-muted-ink">No automatic proposal. Use another value or dismiss.</p>}
              </div>
            </div>
          </div>
        );
      })}
      {s && <p className="text-[13.5px] leading-6 text-ink" data-testid={`reason-${f.ruleId}`}><span className="text-muted-ink">Why: </span>{s.authority.reason}</p>}
    </div>
  );
}
