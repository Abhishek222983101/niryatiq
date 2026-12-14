"use client";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { STAGES } from "@/lib/core/types";
import { STAGE_NAMES } from "@/lib/ui/facts";
import type { ShipmentRow, Stage } from "@/lib/ui/types";

/**
 * The XportPRO stage spine: 02 Order → 07 Reporting, with how many live shipments sit in each stage and a red mark where one is blocked.
 * Each stage links to the register filtered to it. Active = the stage of the open shipment, or the `?stage=` filter.
 */
export function StageSpine({ ships, active, className }: { ships: ShipmentRow[] | undefined; active: Stage | null; className?: string }) {
  return (
    <nav aria-label="Export stages" data-testid="stage-spine" className={cn("rounded-[12px] border border-hairline bg-surface", className)}>
      <div className="flex w-full items-center gap-3 px-3 md:px-4">
      <span className="hidden shrink-0 font-mono text-[11.5px] text-muted-foreground md:inline" aria-hidden>XportPRO stage</span>
      <ol className="flex min-w-0 flex-1 items-stretch overflow-x-auto scroll-thin">
        {STAGES.map((st, i) => {
          const here = (ships ?? []).filter((s) => s.stage === st);
          const blocked = here.some((s) => s.readiness.verdict === "no_go");
          const on = active === st;
          return (
            <li key={st} className="flex shrink-0 items-stretch">
              <Link href={on ? "/app" : `/app?stage=${st}`} data-testid={`stage-${st}`} aria-current={on ? "step" : undefined} title={`${STAGE_NAMES[st]}: ${here.length} shipment${here.length === 1 ? "" : "s"}${blocked ? ", one is blocked" : ""}`}
                className={cn("group relative flex h-11 items-center gap-2 px-3 text-[13px] transition-colors md:h-10", on ? "text-ink" : "text-muted-ink hover:text-ink")}>
                <span className={cn("font-mono text-[11.5px]", on ? "text-ink" : "text-muted-foreground")}>{st}</span>
                <span>{STAGE_NAMES[st]}</span>
                <span className={cn("tabular inline-flex min-w-5 items-center justify-center rounded-[3px] px-1 font-mono text-[11px] leading-5", here.length ? "bg-surface text-ink ring-1 ring-hairline-strong" : "text-muted-foreground/70")}>{here.length}</span>
                {blocked && <span className="size-1.5 rounded-full bg-risk" aria-label="blocked" />}
                {on && <span className="absolute inset-x-3 bottom-0 h-px bg-ink" aria-hidden />}
              </Link>
              {i < STAGES.length - 1 && <span aria-hidden className="flex items-center px-0.5 text-hairline-strong"><svg width="6" height="12" viewBox="0 0 6 12" fill="none"><path d="M1 1l4 5-4 5" stroke="currentColor" /></svg></span>}
            </li>
          );
        })}
      </ol>
      </div>
    </nav>
  );
}
