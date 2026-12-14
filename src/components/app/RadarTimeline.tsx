"use client";

import Link from "next/link";
import { GlowingEffect } from "@/components/ui/glowing-effect";
import { AlertTriangle, CalendarClock, Check } from "lucide-react";
import { deadlineName } from "@/lib/ui/deadlines";
import { fmtDateTime, until } from "@/lib/ui/format";
import { useTick } from "@/lib/ui/live";
import type { Deadline } from "@/lib/ui/types";
import { cn } from "@/lib/utils";

/**
 * The radar as a grouped timeline (pattern: 21st.dev "Activity Timeline", olewandowski1/timeline-3, rebuilt on our tokens):
 * four windows, soonest first. Each date is a marker on one line with a big countdown, what it is, where it comes from,
 * and a plain tag: an open problem puts it at risk, or it is on track. Nothing to decode.
 */
const WINDOWS = [
  { id: "day", label: "Next 24 hours", max: 24 },
  { id: "week", label: "This week", max: 24 * 7 },
  { id: "month", label: "This month", max: 24 * 31 },
  { id: "later", label: "Later", max: Infinity },
] as const;

export function RadarTimeline({ items, names }: { items: Deadline[]; names: Record<string, string | undefined> }) {
  useTick(30000);
  const sorted = [...items].sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const groups = WINDOWS.map((w, i) => ({
    ...w,
    items: sorted.filter((d) => { const h = until(d.dueAt)!.hours; return h <= w.max && (i === 0 || h > WINDOWS[i - 1].max); }),
  }));
  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="grid h-fit gap-2 sm:grid-cols-4 lg:sticky lg:top-24 lg:grid-cols-1" data-testid="radar-summary">
        {groups.map((g) => {
          const hot = g.items.filter((d) => d.touchesBlocker || until(d.dueAt)!.overdue).length;
          return (
            <a key={g.id} href={`#radar-${g.id}`} className={cn("relative rounded-[10px] border bg-surface px-4 py-3 transition-colors hover:border-ink/40", hot ? "border-risk/40" : "border-hairline")}>
              <GlowingEffect />
              <p className="text-[13px] text-muted-ink">{g.label}</p>
              <p className="mt-1 flex items-baseline gap-2"><span className="font-display text-[34px] leading-none tabular">{g.items.length}</span><span className="text-[13px] text-muted-ink">{g.items.length === 1 ? "date" : "dates"}</span></p>
              {hot > 0 && <p className="mt-1 text-[12.5px] font-medium text-risk">{hot} at risk</p>}
            </a>
          );
        })}
      </aside>
      <div data-testid="radar-timeline" className="min-w-0 space-y-8">
        {groups.filter((g) => g.items.length).map((g) => (
          <section key={g.id} id={`radar-${g.id}`} aria-label={g.label} className="scroll-mt-24">
            <h2 className="mb-3 text-[13px] font-medium uppercase tracking-[0.08em] text-muted-ink">{g.label}</h2>
            <ol className="relative ml-4 border-l border-hairline-strong">
              {g.items.map((d) => {
                const u = until(d.dueAt)!;
                const risk = !!d.touchesBlocker || u.overdue;
                return (
                  <li key={`${d.shipmentRef}-${d.code}-${d.dueAt}`} data-testid={`radar-item-${d.code}`} className="relative pb-4 pl-7 last:pb-0">
                    <span className={cn("absolute -left-[13px] top-3 grid size-[26px] place-items-center rounded-full border bg-surface", risk ? "border-risk/60 text-risk" : "border-hairline-strong text-muted-ink")} aria-hidden>
                      {risk ? <AlertTriangle className="size-3.5" strokeWidth={2} /> : <CalendarClock className="size-3.5" strokeWidth={1.75} />}
                    </span>
                    <div className={cn("grid items-center gap-x-5 gap-y-2 rounded-[10px] border bg-surface px-4 py-3 sm:grid-cols-[110px_minmax(0,1fr)_auto]", risk ? "border-risk/35" : "border-hairline")}>
                      <p className={cn("font-display text-[28px] leading-none tabular", risk ? "text-risk" : "text-ink")}>{u.overdue ? "late" : u.text}</p>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-medium">
                          {deadlineName(d.code, d.label)}
                          {d.shipmentRef && <Link href={`/app/s/${d.shipmentRef}`} className="font-mono text-[12.5px] font-normal text-signal hover:underline">{d.shipmentRef}</Link>}
                          {d.shipmentRef && names[d.shipmentRef] && <span className="text-[13px] font-normal text-muted-ink">{names[d.shipmentRef]}</span>}
                        </p>
                        <p className="mt-0.5 truncate text-[13px] text-muted-ink">{fmtDateTime(d.dueAt)} · {d.source}</p>
                      </div>
                      <span className={cn("inline-flex h-7 w-fit items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium", risk ? "bg-risk-soft text-risk" : "bg-good-soft text-good")}>
                        {risk ? <><AlertTriangle className="size-3.5" aria-hidden /> Open problems put it at risk</> : <><Check className="size-3.5" aria-hidden /> On track</>}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
