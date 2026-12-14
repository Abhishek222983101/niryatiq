"use client";
import Link from "next/link";
import { useMemo } from "react";
import { DataTag, EmptyState, ErrorState, PageHeader, Panel, Skeleton } from "@/components/kit";
import { nq } from "@/lib/ui/api";
import { useLive } from "@/lib/ui/live";
import type { Deadline } from "@/lib/ui/types";
import { DeadlineRadar, markTouches } from "./DeadlineRadar";
import { RadarTimeline } from "./RadarTimeline";
import { useShell } from "./providers";

/** S7: every deadline across shipments, soonest first. Red where an open blocker touches the date. */
export function RadarPage() {
  const r = useLive("radar", () => nq.radar(), 15000);
  const { ships } = useShell();
  const noGo = useMemo(() => new Set((ships.data ?? []).filter((x) => x.readiness.verdict === "no_go").map((x) => x.ref)), [ships.data]);
  return (
    <>
      <PageHeader eyebrow="5 · Deadlines" title="Deadline radar" actions={<DataTag kind="live" at={r.updatedAt} stale={r.stale} />}>Every cut-off and legal date, soonest first. Red means an open problem puts the date at risk.</PageHeader>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 md:px-8">
        {r.error && !r.data ? <ErrorState what="the radar" error={r.error} onRetry={() => void r.refresh()} />
          : !r.data ? <Skeleton className="h-48 w-full" />
          : (r.data ?? []).length === 0 ? <EmptyState title="No deadlines yet">They appear once a booking confirmation or a letter of credit has been read.</EmptyState>
          : <RadarTimeline items={(r.data ?? []).map((d) => markTouches([d], noGo.has(d.shipmentRef ?? ""))[0])} names={Object.fromEntries((ships.data ?? []).map((x) => [x.ref, x.buyer?.name]))} />}
      </div>
    </>
  );
}
