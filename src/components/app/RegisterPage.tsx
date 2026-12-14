"use client";
import Link from "next/link";
import { BorderBeam } from "@/components/ui/border-beam";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Plus, X } from "lucide-react";
import { btn, Chip, DataTag, EmptyState, ErrorState, PageHeader, Skeleton, Switch } from "@/components/kit";
import { nq } from "@/lib/ui/api";
import { useLive } from "@/lib/ui/live";
import { plural, until } from "@/lib/ui/format";
import { deadlineName } from "@/lib/ui/deadlines";
import { STAGE_NAMES } from "@/lib/ui/facts";
import { STAGES } from "@/lib/core/types";
import type { ShipmentRow } from "@/lib/ui/types";
import { useShell } from "./providers";
import { NewShipment } from "./NewShipment";
import { StageSpine } from "./StageSpine";
import { ShipmentRegister, sortRows } from "./ShipmentRegister";

/** S2: see every shipment's state and open the one that needs you. */
export function RegisterPage() {
  const { ships } = useShell();
  const router = useRouter();
  const sp = useSearchParams();
  const stage = sp.get("stage");
  const [history, setHistory] = useState(false);
  const [localNew, setLocalNew] = useState(false);
  const creating = localNew || sp.get("new") === "1";
  const past = useLive("history", () => nq.shipments.list({ history: true }), 60000);
  const closeNew = (o: boolean) => { setLocalNew(o); if (!o && sp.get("new")) router.replace("/app"); };

  const live = ships.data;
  const rows: ShipmentRow[] | undefined = history ? past.data : live;
  const shown = rows?.filter((r) => !stage || r.stage === stage);
  const needs = live ? sortRows(live)[0] : undefined;
  const needsYou = needs && !needs.isHistory && needs.readiness.verdict === "no_go" ? needs : null;
  const u = until(needsYou?.readiness.nextDeadline?.dueAt);

  return (
    <>
      <PageHeader eyebrow="1 · Shipments" title="Shipments" actions={
        <>
          <Switch checked={history} onChange={setHistory} testid="register-history-toggle" label="Show past shipments" count={<span data-testid="register-history-count">{past.data?.length ?? ""}</span>} />
          <button type="button" data-testid="new-shipment-open" onClick={() => setLocalNew(true)} className={btn.primary}><Plus className="size-4" aria-hidden /> New shipment</button>
        </>
      }>
        Every shipment on its export stage. The one that needs you is first.
      </PageHeader>
      <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-7 md:px-8">
        <StageSpine ships={ships.data} active={stage && (STAGES as readonly string[]).includes(stage) ? (stage as never) : null} />
        {needsYou && !history && (
          <div data-testid="needs-you" className="relative flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-risk/30 bg-risk-soft px-5 py-4">
            <BorderBeam size={110} duration={8} />
            <p className="text-[14.5px] leading-6">
              <span className="font-medium">{needsYou.ref} needs you.</span>{" "}
              {plural(needsYou.readiness.blockers.length, "blocker")} stop it from going
              {u && needsYou.readiness.nextDeadline ? <>; {deadlineName(needsYou.readiness.nextDeadline.code)} is {u.overdue ? u.text : `in ${u.text}`}</> : null}.
            </p>
            <Link href={`/app/s/${needsYou.ref}`} data-testid="needs-you-open" className={btn.primary}>Open {needsYou.ref} <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
        )}
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            {stage && (STAGES as readonly string[]).includes(stage)
              ? <Chip tone="info" className="h-7 gap-2 pl-2.5 pr-1">Stage {stage} {STAGE_NAMES[stage]}<Link href="/app" aria-label="Clear the stage filter" className="inline-flex size-6 items-center justify-center rounded-[3px] hover:bg-surface"><X className="size-3.5" aria-hidden /></Link></Chip>
              : <span>{history ? "Past shipments, newest first" : `${shown?.length ?? "…"} live shipments`}</span>}
          </div>
          {!history && <DataTag kind="live" at={ships.updatedAt} stale={ships.stale} />}
        </div>
        {!rows && !(history ? past.error : ships.error) && <div className="space-y-2" data-testid="register-loading"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>}
        {!rows && (history ? past.error : ships.error) ? <ErrorState what="the register" error={history ? past.error : ships.error} onRetry={() => void (history ? past.refresh() : ships.refresh())} /> : null}
        {shown && shown.length > 0 && <ShipmentRegister rows={shown} history={history} />}
        {shown && shown.length === 0 && (
          <EmptyState title={stage ? `No shipments in ${STAGE_NAMES[stage] ?? "this stage"}` : history ? "No past shipments" : "Start a shipment"} action={stage ? <Link href="/app" className={btn.secondary}>Show all stages</Link> : !history ? <button type="button" onClick={() => setLocalNew(true)} className={btn.primary}><Plus className="size-4" aria-hidden /> New shipment</button> : undefined}>
            {stage ? "Nothing is waiting at this stage right now." : !history ? "Name it, then drop the buyer's order, invoice, packing list or a photo. Any format." : "Closed shipments show up here."}
          </EmptyState>
        )}
      </div>
      <NewShipment open={creating} onOpenChange={closeNew} />
    </>
  );
}
