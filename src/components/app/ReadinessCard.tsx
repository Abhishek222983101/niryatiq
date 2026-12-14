"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn, DataTag, Skeleton, StatusMark } from "@/components/kit";
import { inr, plural, until } from "@/lib/ui/format";
import { deadlineName } from "@/lib/ui/deadlines";
import { useTick } from "@/lib/ui/live";
import { useWorkspace } from "./useWorkspace";

/** Go / No-Go in one glance: the verdict, what blocks it, the rupees at risk with their basis, the next deadline, and the one next action. */
export function ReadinessCard({ onAdd, compact }: { onAdd: () => void; compact?: boolean }) {
  const { ref, detail, findings, docs, openFinding, maxBlockers, working } = useWorkspace();
  const [why, setWhy] = useState(false);
  const [list, setList] = useState(false);
  useTick(30000);
  const r = detail.data?.readiness;
  const status = detail.data?.shipment.status;
  const verdict = r?.verdict;
  const [stamp, setStamp] = useState(0);
  const prev = useRef<string>(undefined);
  useEffect(() => { if (prev.current !== undefined && verdict && prev.current !== verdict) setStamp((k) => k + 1); prev.current = verdict; }, [verdict]);

  if (!r) return <div className="rounded-[10px] border border-hairline bg-surface p-4"><Skeleton className="h-7 w-24" /><Skeleton className="mt-3 h-4 w-full" /><Skeleton className="mt-2 h-4 w-2/3" /></div>;

  const nDocs = Math.max(docs.data?.length ?? 0, detail.data?.shipment.documentCount ?? 0);
  const empty = nDocs === 0 && status !== "handed_off";
  const open = (findings.data ?? []).filter((f) => f.status === "open");
  const withInr = open.filter((f) => f.impact.inr);
  const unread = (docs.data ?? []).filter((d) => d.status === "received" || d.status === "classified").length;
  const nb = r.blockers.length;
  const cleared = Math.max(0, maxBlockers - nb);
  const u = until(r.nextDeadline?.dueAt);
  const go = r.verdict === "go" && !empty;
  const packed = status === "pack_ready" || status === "handed_off" || status === "cha_back";

  const head = empty ? { word: "No documents yet", tone: "text-ink" } : working || r.verdict === "checking" ? { word: "Checking", tone: "text-ink" } : go ? { word: "Go", tone: "text-good" } : { word: "No-Go", tone: "text-risk" };
  const summary = empty ? "Drop the buyer's order, invoice, packing list or a photo."
    : working || r.verdict === "checking" ? (unread ? `Reading ${plural(unread, "document")}…` : "Checking every fact against every document…")
    : go ? (packed ? "The pack is written from the verified record." : "Everything that blocks is cleared. Ready to generate.")
    : `${plural(nb, "blocker")} stop${nb === 1 ? "s" : ""} ${ref} from going.`;

  const primary = (() => {
    if (empty) return <button type="button" data-testid="readiness-primary" onClick={onAdd} className={cn(btn.primary, "w-full")}>Add documents</button>;
    if (working || r.verdict === "checking") return <button type="button" data-testid="readiness-primary" disabled className={cn(btn.primary, "w-full")}>Reading documents…</button>;
    if (go && packed) return <Link data-testid="readiness-primary" href={`/app/s/${ref}/pack`} className={cn(btn.primary, "w-full")}>Open the pack <ArrowRight className="size-4" aria-hidden /></Link>;
    if (go) return <Link data-testid="readiness-primary" href={`/app/s/${ref}/pack`} className={cn(btn.primary, "w-full")}>Generate the pack <ArrowRight className="size-4" aria-hidden /></Link>;
    return <button type="button" data-testid="readiness-primary" onClick={() => openFinding(r.blockers[0]?.findingId ?? null)} className={cn(btn.primary, "w-full")}>Resolve {nb} {nb === 1 ? "blocker" : "blockers"} <ArrowRight className="size-4" aria-hidden /></button>;
  })();

  return (
    <section aria-label="Readiness" data-testid="readiness-card" data-verdict={empty ? "empty" : r.verdict === "checking" || working ? "checking" : r.verdict} className="rounded-[10px] border border-hairline bg-surface">
      <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
        <h2 className="text-[13px] font-medium text-muted-ink">Readiness</h2>
        <DataTag kind="live" at={detail.updatedAt} stale={detail.stale} />
      </div>
      <div className="px-4 pb-4 pt-3.5">
        <div role="status" aria-live="polite">
          <p key={stamp} className={cn("flex items-center gap-2 text-[30px] font-medium leading-9 tracking-[-0.02em]", head.tone, stamp > 0 && "stamp-in")} data-testid="readiness-verdict">
            {go && <StatusMark state="done" size={26} />}
            {(working || r.verdict === "checking") && !empty && <StatusMark state="working" size={22} />}
            {head.word}
          </p>
          <p className="mt-1 text-[14px] leading-5 text-muted-ink">{summary}</p>
        </div>
        {!empty && maxBlockers > 0 && (
          <div className="mt-3.5" data-testid="blocker-progress">
            <div className="flex gap-1" aria-hidden>{Array.from({ length: maxBlockers }).map((_, i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-300", i < cleared ? "bg-good" : "bg-risk/70")} />)}</div>
            <p className="mt-1.5 text-[12.5px] text-muted-foreground"><span className="tabular" data-testid="readiness-blockers">{nb}</span> open · {cleared} of {maxBlockers} cleared</p>
          </div>
        )}
        {!empty && nb > 0 && compact && <button type="button" aria-expanded={list} data-testid="readiness-blockers-toggle" onClick={() => setList((l) => !l)} className="mt-1 inline-flex h-9 items-center gap-1 text-[13px] text-signal">{list ? "Hide the blockers" : `Show the ${nb} blockers`}<ChevronDown className={cn("size-3.5 transition-transform", list && "rotate-180")} aria-hidden /></button>}
        {!empty && nb > 0 && (!compact || list) && (
          <ul className="mt-3 space-y-0.5" aria-label="Blockers">
            {r.blockers.slice(0, 7).map((b) => (
              <li key={b.findingId}>
                <button type="button" onClick={() => openFinding(b.findingId)} title={b.message} className="group flex w-full items-center gap-2.5 rounded-[8px] px-2 py-2 text-left hover:bg-surface-2">
                  <span className="size-1.5 shrink-0 rounded-full bg-risk" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{blockerName(b.ruleId)}</span>
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{b.ruleId}</span>
                  <span className="sr-only">{b.message}</span>
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {!empty && (r.inrAtRisk > 0 || r.warnings > 0) && (
          <div className="mt-3.5 border-t border-hairline pt-3">
            {r.inrAtRisk > 0 && (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-[13px] text-muted-ink">At risk</span>
                  <span className="flex items-center gap-1.5"><span data-testid="readiness-inr" className="tabular text-[17px] font-medium">{inr(r.inrAtRisk)}</span>{!r.inrVerified && <DataTag kind="unverified" />}</span>
                </div>
                <button type="button" aria-expanded={why} data-testid="readiness-inr-why" onClick={() => setWhy((w) => !w)} className="mt-1 inline-flex h-8 items-center gap-1 text-[12.5px] text-signal hover:underline">Why this amount <ChevronDown className={cn("size-3.5 transition-transform", why && "rotate-180")} aria-hidden /></button>
                {why && (
                  <ul className="mt-1 space-y-2 text-[12.5px] leading-[18px]" data-testid="readiness-inr-basis">
                    {withInr.map((f) => <li key={f.id}><span className="font-mono text-[11.5px]">{f.ruleId}</span> <span className="tabular font-medium">{inr(f.impact.inr!)}</span> <span className="text-muted-ink">{f.impact.basis}</span> {!f.impact.verified && <DataTag kind="unverified" className="ml-1" />}</li>)}
                  </ul>
                )}
              </>
            )}
            {r.warnings > 0 && <p className="mt-2 text-[12.5px] text-warn">{plural(r.warnings, "warning")} to look at</p>}
          </div>
        )}
        {!empty && r.nextDeadline && u && (
          <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-hairline pt-3 text-[13px]">
            <span className="text-muted-ink">Next deadline</span>
            <span className="text-right"><span>{deadlineName(r.nextDeadline.code)}</span> <span className={cn("tabular font-medium", u.overdue || u.hours < 24 ? "text-risk" : u.hours < 72 ? "text-warn" : "text-muted-ink")}>{u.overdue ? u.text : `in ${u.text}`}</span></span>
          </div>
        )}
        <div className="mt-4">{primary}</div>
      </div>
    </section>
  );
}

/** A short name for a blocker, from its rule family (the full sentence is the tooltip and the finding itself). */
const FAMILY: Record<string, string> = { QTY: "Quantity differs", WGT: "Weight differs", PRC: "Price differs", HSC: "HS code differs", DOC: "Document number differs", PTY: "Party name differs", SHP: "Shipping detail differs", SUP: "Supplier invoice differs" };
function blockerName(ruleId: string): string { return FAMILY[ruleId.slice(0, 3)] ?? "Needs a decision"; }
