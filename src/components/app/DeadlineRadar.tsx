"use client";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { fmtDateTime, until } from "@/lib/ui/format";
import { deadlineName } from "@/lib/ui/deadlines";
import { useTick } from "@/lib/ui/live";
import type { Deadline } from "@/lib/ui/types";

const WINDOW_H = 24 * 14;
/** The dates a No-Go shipment cannot meet while a blocker is open: nothing is generated, handed off or presented until it is cleared. */
const GATED = new Set(["si_cutoff", "lc_latest_shipment", "lc_presentation"]);
export const markTouches = (items: Deadline[], noGo: boolean): Deadline[] => items.map((d) => ({ ...d, touchesBlocker: d.touchesBlocker ?? (noGo && GATED.has(d.code)) }));
/** Time-left bars. `mini` is the workspace rail; `full` groups across shipments on the radar page. Red when an open blocker touches the date. */
export function DeadlineRadar({ items, mini, className }: { items: Deadline[]; mini?: boolean; className?: string }) {
  useTick(30000);
  const rows = [...items].sort((a, b) => a.dueAt.localeCompare(b.dueAt)).filter((d) => !mini || until(d.dueAt)!.hours > -48).slice(0, mini ? 4 : 99);
  if (!rows.length) return <p className="text-[13px] text-muted-ink">No deadlines yet. They appear once the booking and the LC are read.</p>;
  return (
    <ul data-testid="deadline-radar" className={cn("space-y-3", className)}>
      {rows.map((d) => {
        const u = until(d.dueAt)!;
        const pct = Math.max(4, Math.min(100, (1 - Math.max(0, u.hours) / WINDOW_H) * 100));
        const tone = d.touchesBlocker ? "bg-risk" : u.overdue || u.hours < 24 ? "bg-risk" : u.hours < 72 ? "bg-warn" : "bg-muted-foreground/50";
        return (
          <li key={`${d.shipmentRef}-${d.code}`} data-testid={`deadline-${d.code}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-[13px]">
                {!mini && d.shipmentRef && <Link href={`/app/s/${d.shipmentRef}`} className="mr-2 font-mono text-[12px] text-signal hover:underline">{d.shipmentRef}</Link>}
                {deadlineName(d.code, d.label)}
              </span>
              <span className={cn("tabular shrink-0 text-[12.5px]", d.touchesBlocker || u.overdue || u.hours < 24 ? "font-medium text-risk" : "text-muted-ink")}>{u.overdue ? u.text : `in ${u.text}`}</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden><div className={cn("h-full rounded-full", tone)} style={{ width: `${pct}%` }} /></div>
            {!mini && <p className="mt-1 text-[12px] text-muted-foreground">{fmtDateTime(d.dueAt)} · {d.source}{d.touchesBlocker ? " · an open blocker touches this date" : ""}</p>}
          </li>
        );
      })}
    </ul>
  );
}
