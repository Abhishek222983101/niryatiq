"use client";
import Link from "next/link";
import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Chip, DataTag } from "@/components/kit";
import { fmtDate, inr, until } from "@/lib/ui/format";
import { STAGE_NAMES } from "@/lib/ui/facts";
import type { ShipmentRow } from "@/lib/ui/types";
import { DeadlineLeft, ReadinessChip } from "./Readiness";

const rank = (r: ShipmentRow) => (r.isHistory ? 9 : r.status === "closed" ? 8 : r.readiness.verdict === "no_go" ? 0 : r.readiness.verdict === "checking" && r.status !== "draft" ? 1 : r.status === "draft" ? 3 : 2);

/** Needs attention first (soonest deadline within), history by date. The order is stable between polls. */
export function sortRows(rows: ShipmentRow[]) {
  return [...rows].sort((a, b) => {
    const d = rank(a) - rank(b);
    if (d) return d;
    if (a.isHistory) return (b.exportDate ?? "").localeCompare(a.exportDate ?? "");
    const ad = a.readiness.nextDeadline?.dueAt ?? "9", bd = b.readiness.nextDeadline?.dueAt ?? "9";
    return ad.localeCompare(bd) || a.ref.localeCompare(b.ref);
  });
}

function Dest({ r }: { r: ShipmentRow }) {
  return <span className="inline-flex items-center gap-1.5"><span className="font-mono text-[12.5px]">{r.destination?.portCode ?? "—"}</span>{r.destination?.country && <span className="text-muted-foreground">{r.destination.country}</span>}</span>;
}
function Money({ r }: { r: ShipmentRow }) {
  if (!r.readiness.inrAtRisk) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5" title="Total of the open problems. Open the shipment to see the basis for each.">
      <span className="tabular font-medium">{inr(r.readiness.inrAtRisk)}</span>
      {!r.readiness.inrVerified && <DataTag kind="unverified" />}
    </span>
  );
}

export function ShipmentRegister({ rows, history }: { rows: ShipmentRow[]; history?: boolean }) {
  const sorted = useMemo(() => sortRows(rows), [rows]);
  return (
    <>
      {/* 1100+: table */}
      <div className="hidden overflow-hidden rounded-[10px] border border-hairline bg-surface md:block">
        <table data-testid="register-table" className="w-full border-collapse text-left text-[14px]">
          <caption className="sr-only">Shipments</caption>
          <thead>
            <tr className="border-b border-hairline bg-surface-2/60 text-[12.5px] text-muted-foreground">
              {["Shipment", "Destination", "Stage", "Readiness", "Next deadline", "At risk"].map((h, i) => <th key={h} scope="col" className={cn("px-4 py-2.5 font-normal", i === 5 && "text-right")}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id} data-testid={`register-row-${r.ref}`} className="group relative border-b border-hairline last:border-0 hover:bg-surface-2/50">
                <td className="px-4 py-3">
                  <Link href={`/app/s/${r.ref}`} className="after:absolute after:inset-0 after:content-['']" aria-label={`Open ${r.ref}`}>
                    <span className="font-mono text-[13px] font-medium">{r.ref}</span>
                  </Link>
                  <span className="ml-2.5 inline-block max-w-[34ch] truncate align-bottom text-muted-ink">{r.buyer?.name ?? r.title}</span>
                  {r.mode && <Chip className="ml-2 h-5 text-[11px]">{r.mode === "SEA" ? "Sea" : "Air"}</Chip>}
                </td>
                <td className="px-4 py-3"><Dest r={r} /></td>
                <td className="px-4 py-3 text-muted-ink"><span className="font-mono text-[12px] text-muted-foreground">{r.stage}</span> {STAGE_NAMES[r.stage]}</td>
                <td className="px-4 py-3">{history ? <span className="text-muted-ink">Closed {fmtDate(r.exportDate)}</span> : <ReadinessChip row={r} />}</td>
                <td className="px-4 py-3">{history ? <span className="text-muted-foreground">—</span> : <DeadlineLeft dl={r.readiness.nextDeadline} />}</td>
                <td className="px-4 py-3 text-right">{history ? null : <Money r={r} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* under 768: cards */}
      <ul className="space-y-2.5 md:hidden" data-testid="register-cards">
        {sorted.map((r) => {
          const u = until(r.readiness.nextDeadline?.dueAt);
          return (
            <li key={r.id} className="relative rounded-[10px] border border-hairline bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/app/s/${r.ref}`} className="after:absolute after:inset-0 after:content-['']"><span className="font-mono text-[14px] font-medium">{r.ref}</span></Link>
                  <p className="mt-0.5 truncate text-[14px] text-muted-ink">{r.buyer?.name ?? r.title}</p>
                </div>
                {history ? <span className="text-[12px] text-muted-ink">Closed</span> : <ReadinessChip row={r} />}
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
                <div><dt className="text-muted-foreground">Destination</dt><dd><Dest r={r} /></dd></div>
                <div><dt className="text-muted-foreground">Stage</dt><dd>{r.stage} {STAGE_NAMES[r.stage]}</dd></div>
                {!history && <div><dt className="text-muted-foreground">Next deadline</dt><dd>{u ? <DeadlineLeft dl={r.readiness.nextDeadline} /> : "None"}</dd></div>}
                {!history && <div><dt className="text-muted-foreground">At risk</dt><dd><Money r={r} /></dd></div>}
              </dl>
              <ArrowUpRight className="absolute right-3 bottom-3 size-4 text-muted-foreground" aria-hidden />
            </li>
          );
        })}
      </ul>
    </>
  );
}
