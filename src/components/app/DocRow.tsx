"use client";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Camera, FileSpreadsheet, FileText, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn, Chip, StatusMark } from "@/components/kit";
import { nq, errorCopy } from "@/lib/ui/api";
import { invalidate } from "@/lib/ui/live";
import { docName } from "@/lib/ui/facts";
import { DOC_TYPES } from "@/lib/core/types";
import type { DocSummary, ShipmentRow } from "@/lib/ui/types";

export function DocIcon({ fileName, className }: { fileName: string; className?: string }) {
  const p = { className, strokeWidth: 1.6, "aria-hidden": true as const };
  return /\.xlsx?$|\.csv$/i.test(fileName) ? <FileSpreadsheet {...p} /> : /\.(jpe?g|png|webp)$/i.test(fileName) ? <Camera {...p} /> : /\.eml$/i.test(fileName) ? <Mail {...p} /> : <FileText {...p} />;
}
const stateOf = (d: DocSummary) => (d.status === "failed" ? "failed" : d.status === "read" || d.status === "checked" ? "done" : !d.shipmentRef ? "idle" : "working") as "failed" | "done" | "working" | "idle";
const STATUS_TEXT: Record<DocSummary["status"], string> = { received: "Received", classified: "Reading…", read: "Read", checked: "Checked", failed: "Couldn't read" };

export function TypeChip({ d }: { d: DocSummary }) {
  const low = d.docTypeConfidence < 0.7;
  return <Chip tone={low ? "warn" : "neutral"} title={`Typed with ${Math.round(d.docTypeConfidence * 100)} % confidence`} className={cn("h-6")}><span data-testid={`type-chip-${d.id}`}>{docName(d.docType)}<span className="ml-1.5 tabular font-mono text-[11px]">{Math.round(d.docTypeConfidence * 100)}%</span></span></Chip>;
}

/** One document: file, state, type and where it is filed. Low confidence or unfiled documents ask one plain question. */
export function DocRow({ d, ships, onOpen, compact, inShipment }: { d: DocSummary; ships?: ShipmentRow[]; onOpen?: () => void; compact?: boolean; /** listed inside its own shipment: no shipment chip, no filing reason, the row opens the source */ inShipment?: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [pick, setPick] = useState(false);
  const low = d.docTypeConfidence < 0.7 && d.docType !== "OTHER" || (d.docType === "OTHER" && !d.shipmentRef);
  const unfiled = !d.shipmentRef;

  const run = async (what: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(what);
    try { await fn(); toast.success(ok); invalidate("docs"); invalidate("msgs"); invalidate("unfiled"); invalidate("ships"); }
    catch (e) { toast.error(errorCopy(e)); }
    finally { setBusy(null); }
  };
  const confirmType = (t: string) => run("type", () => nq.documents.setType(d.id, t), `Typed as ${docName(t).toLowerCase()}`);
  const liveShips = (ships ?? []).filter((s) => !s.isHistory);

  return (
    <li data-testid={`doc-${d.id}`} className={inShipment ? "px-4 py-2.5 transition-colors hover:bg-surface-2/60" : "rounded-[8px] border border-hairline bg-surface px-3.5 py-3"}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <DocIcon fileName={d.fileName} className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-mono text-[13px]" title={d.fileName}>{d.fileName}</span>
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-ink" role="status"><StatusMark state={stateOf(d)} size={14} />{!d.shipmentRef && d.status === "classified" ? "Not filed" : STATUS_TEXT[d.status]}</span>
        <TypeChip d={d} />
        {!compact && !inShipment && d.shipmentRef && <Link href={`/app/s/${d.shipmentRef}`} data-testid={`filed-${d.id}`} className="inline-flex h-6 items-center rounded-[4px] border border-hairline-strong px-2 font-mono text-[12px] text-signal hover:border-signal">{d.shipmentRef}</Link>}
        {onOpen && (inShipment
          ? <button type="button" onClick={onOpen} className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[13px] text-signal hover:bg-brand-soft">Open<span aria-hidden>→</span><span className="sr-only"> the source of {d.fileName}</span></button>
          : <button type="button" onClick={onOpen} className={btn.small}>Open source</button>)}
      </div>
      {d.status === "failed" && <p role="alert" className="mt-2 text-[13px] text-risk">We couldn&apos;t read this one{d.errorCode === "E_OCR_FAILED" ? ": the scan is too faint. Try a clearer photo." : ". Try again or drop a cleaner copy."}</p>}
      {!compact && !inShipment && d.filing?.reason && d.shipmentRef && <p className="mt-1.5 pl-7 text-[12.5px] text-muted-foreground">{d.filing.reason}</p>}
      {low && !compact && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-[6px] bg-warn-soft px-3 py-2 text-[13.5px]">
          <span className="text-warn">Is this {/^[aeiou]/i.test(docName(d.docType)) ? "an" : "a"} {docName(d.docType).toLowerCase()}?</span>
          <button type="button" data-testid={`type-confirm-${d.id}`} disabled={!!busy} onClick={() => confirmType(d.docType)} className={btn.small}>{busy === "type" ? "Saving…" : "Yes"}</button>
          {!pick ? <button type="button" onClick={() => setPick(true)} className={btn.small}>It&apos;s something else</button>
            : <select aria-label="Document type" autoFocus defaultValue="" onChange={(e) => e.target.value && confirmType(e.target.value)} className="h-9 rounded-[3px] border border-hairline-strong bg-surface px-2 text-[13px]"><option value="" disabled>Pick a type</option>{DOC_TYPES.map((t) => <option key={t} value={t}>{docName(t)}</option>)}</select>}
        </div>
      )}
      {unfiled && !compact && !low && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-[6px] bg-surface-2 px-3 py-2 text-[13.5px]">
          <span className="text-muted-ink">{d.filing?.reason ?? "Not filed to a shipment yet."}</span>
        </div>
      )}
      {unfiled && !compact && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[13.5px]">
          <span className="text-muted-ink">File it to:</span>
          <button type="button" data-testid={`filing-new-${d.id}`} disabled={!!busy} onClick={() => run("file", () => nq.documents.file(d.id, { newShipment: { title: "Thames Street Apparel, new order", buyerPartyId: "par_Tham" } }), "Started a new shipment")} className={btn.small}>{busy === "file" ? "Filing…" : "A new shipment for this buyer"}</button>
          {liveShips.length > 0 && (
            <select aria-label="File to an existing shipment" defaultValue="" data-testid={`filing-confirm-${d.id}`} disabled={!!busy} onChange={(e) => e.target.value && run("file", () => nq.documents.file(d.id, { shipment: e.target.value }), `Filed to ${e.target.value}`)} className="h-9 rounded-[3px] border border-hairline-strong bg-surface px-2 text-[13px]">
              <option value="" disabled>An existing one</option>{liveShips.map((s) => <option key={s.ref} value={s.ref}>{s.ref} · {s.buyer?.name ?? s.title}</option>)}
            </select>
          )}
        </div>
      )}
    </li>
  );
}
