"use client";
import { cn } from "@/lib/utils";
import { StatusMark } from "@/components/kit";
import type { Readiness, ShipmentRow } from "@/lib/ui/types";
import { plural, until } from "@/lib/ui/format";
import { deadlineName } from "@/lib/ui/deadlines";
import { useTick } from "@/lib/ui/live";

/** The one-glance state of a shipment: word + colour, never colour alone. */
export function ReadinessChip({ row, className }: { row: Pick<ShipmentRow, "status" | "readiness">; className?: string }) {
  const r = row.readiness;
  const empty = row.status === "draft";
  const closed = row.status === "closed";
  const tone = closed || empty ? "border-hairline-strong text-muted-ink" : r.verdict === "go" ? "border-good/40 bg-good-soft text-good" : r.verdict === "no_go" ? "border-risk/40 bg-risk-soft text-risk" : "border-hairline-strong text-muted-ink";
  const label = closed ? "Closed" : empty ? "No documents" : r.verdict === "go" ? "Go" : r.verdict === "no_go" ? "No-Go" : "Checking";
  return (
    <span data-testid="readiness-chip" data-verdict={closed ? "closed" : empty ? "empty" : r.verdict} className={cn("inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-[4px] border px-2 text-[12px] font-medium leading-none", tone, className)}>
      {!closed && !empty && r.verdict === "checking" && <StatusMark state="working" size={12} />}
      {label}
      {r.verdict === "no_go" && !closed && <span className="tabular font-normal">· {plural(r.blockers.length, "blocker")}</span>}
    </span>
  );
}

/** Next deadline with the time left; red under 24 h or overdue, amber under 3 days. Re-renders each minute so it stays true. */
export function DeadlineLeft({ dl, className }: { dl: Readiness["nextDeadline"]; className?: string }) {
  useTick(30000);
  if (!dl) return <span className="text-muted-foreground">None</span>;
  const u = until(dl.dueAt);
  if (!u) return null;
  const tone = u.overdue || u.hours < 24 ? "text-risk" : u.hours < 72 ? "text-warn" : "text-muted-ink";
  return (
    <span className={cn("inline-flex flex-col leading-tight", className)}>
      <span className="text-[13px]">{deadlineName(dl.code)}</span>
      <span className={cn("tabular text-[12px]", tone)}>{u.overdue ? u.text : `in ${u.text}`}</span>
    </span>
  );
}
