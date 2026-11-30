"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { DEMO, getShipment, listShipments, setDocCheck, type Shipment } from "@/lib/store";
import { formatHs } from "@/lib/hs-format";
import { formatINR, formatNum } from "@/lib/format";
import type { ExtractResult, Mismatch } from "@/lib/docs/types";
import { HowTo } from "@/components/landing/HowTo";
import { DropZone } from "./DropZone";
import { cn } from "@/lib/utils";

type Slot = "invoice" | "packing";
type SlotState = { result: ExtractResult | null; busy: boolean; error: string | null };
const EMPTY: SlotState = { result: null, busy: false, error: null };

export function DocumentCheck() {
  const router = useRouter();
  const params = useSearchParams();
  const [ships, setShips] = useState<Shipment[]>(Object.values(DEMO));
  const [shipId, setShipId] = useState(params.get("ship") ?? "demo-ramesh");
  const [slots, setSlots] = useState<Record<Slot, SlotState>>({ invoice: EMPTY, packing: EMPTY });
  const [mismatches, setMismatches] = useState<Mismatch[] | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser storage once after mount
    setShips([...listShipments(), ...Object.values(DEMO)]);
  }, []);
  const ship = useMemo(() => ships.find((s) => s.id === shipId) ?? getShipment(shipId) ?? DEMO["demo-ramesh"], [ships, shipId]);

  async function readFile(slot: Slot, file: File) {
    setSlots((s) => ({ ...s, [slot]: { result: null, busy: true, error: null } }));
    setMismatches(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not read that file.");
      setSlots((s) => ({ ...s, [slot]: { result: body as ExtractResult, busy: false, error: null } }));
    } catch (e) {
      setSlots((s) => ({ ...s, [slot]: { result: null, busy: false, error: (e as Error).message } }));
    }
  }

  async function loadDemo(kind: "clean" | "faulty") {
    for (const [slot, f] of [["invoice", `invoice-${kind}.pdf`], ["packing", `packing-${kind}.pdf`]] as const) {
      const blob = await (await fetch(`/demo/${f}`)).blob();
      await readFile(slot, new File([blob], f, { type: "application/pdf" }));
    }
  }

  const docs = [slots.invoice.result, slots.packing.result].filter(Boolean) as ExtractResult[];
  useEffect(() => {
    if (docs.length === 0) return;
    let live = true;
    (async () => {
      const res = await fetch("/api/crosscheck", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shipment: { hs8: ship.hs8, qty: ship.qty, fob_inr: ship.fob_inr }, docs: docs.map((d) => d.doc) }) });
      if (!res.ok || !live) return;
      const { mismatches: m } = (await res.json()) as { mismatches: Mismatch[] };
      if (!live) return;
      setMismatches(m);
      setDocCheck(ship.id, { issues: m.length, ids: m.map((x) => x.id), at: Date.now() });
      if (docs.length === 2) m.length ? toast.warning(`${m.length} issue${m.length > 1 ? "s" : ""} found`, { description: "Fix them before you file the shipping bill." }) : toast.success("Documents agree", { description: "No mismatches found." });
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the extracted documents or the shipment change
  }, [slots.invoice.result, slots.packing.result, ship.id]);

  const both = docs.length === 2;
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-8 md:px-8">
      <h1 className="font-display text-[40px] leading-[1] md:text-[52px]">Check my documents</h1>
      <p className="mt-3 max-w-[60ch] text-[16px] leading-7 text-muted-foreground">Upload the invoice and packing list. We read both, then compare them with each other and with the shipment you described, the way customs will.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[220px] flex-1">
              <label htmlFor="ship" className="text-[14px] font-medium">Shipment</label>
              <select id="ship" value={shipId} onChange={(e) => { setShipId(e.target.value); setSlots({ invoice: EMPTY, packing: EMPTY }); setMismatches(null); router.replace(`/documents?ship=${e.target.value}`); }} className="mt-2 h-11 w-full rounded-[3px] border border-hairline-strong bg-surface px-3 text-[15px] focus:border-signal focus:outline-none">
                {ships.map((s) => <option key={s.id} value={s.id}>{s.product} → {s.destination}</option>)}
              </select>
            </div>
            <p className="pb-2.5 font-mono text-[12px] text-muted-foreground">HS {formatHs(ship.hs8)} · {formatNum(ship.qty)} {ship.unit} · {formatINR(ship.fob_inr)}</p>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <DropZone testId="file-invoice" label="Commercial invoice" hint="PDF, up to 8 MB" file={slots.invoice.result?.filename ?? null} busy={slots.invoice.busy} error={slots.invoice.error} onFile={(f) => readFile("invoice", f)} onClear={() => { setSlots((s) => ({ ...s, invoice: EMPTY })); setMismatches(null); }} />
            <DropZone testId="file-packing" label="Packing list" hint="PDF, up to 8 MB" file={slots.packing.result?.filename ?? null} busy={slots.packing.busy} error={slots.packing.error} onFile={(f) => readFile("packing", f)} onClear={() => { setSlots((s) => ({ ...s, packing: EMPTY })); setMismatches(null); }} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
            <span className="text-muted-foreground">No documents handy?</span>
            <button type="button" data-testid="demo-faulty" onClick={() => loadDemo("faulty")} className="underline decoration-hairline-strong underline-offset-4 hover:decoration-foreground">Use demo files with mistakes</button>
            <button type="button" data-testid="demo-clean" onClick={() => loadDemo("clean")} className="underline decoration-hairline-strong underline-offset-4 hover:decoration-foreground">Use correct demo files</button>
            <a href="/demo/invoice-faulty.pdf" download className="text-muted-foreground underline underline-offset-4 hover:text-foreground">Download them</a>
          </div>

          {docs.length > 0 && (
            <div className="mt-8 grid gap-4 sm:grid-cols-2" data-testid="extracted">
              {docs.map((d) => (
                <div key={d.filename} className="border border-hairline bg-surface">
                  <div className="flex items-center justify-between border-b border-hairline px-3.5 py-2.5">
                    <p className="text-[13px] font-medium">{d.doc.kind === "invoice" ? "Invoice" : d.doc.kind === "packing_list" ? "Packing list" : "Document"}</p>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">{d.method === "ai" ? <><Sparkles className="size-3" aria-hidden /> read by AI</> : "read by pattern"}</span>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 px-3.5 py-3 text-[13px]">
                    {([["HS code", d.doc.hs8 ? formatHs(d.doc.hs8.padEnd(8, "0")) : null], ["Quantity", d.doc.qty != null ? `${formatNum(d.doc.qty)} ${d.doc.unit ?? ""}` : null], ["Total", d.doc.total_amount != null ? formatINR(d.doc.total_amount) : null], ["Net weight", d.doc.net_wt_kg != null ? `${formatNum(d.doc.net_wt_kg)} kg` : null], ["Gross weight", d.doc.gross_wt_kg != null ? `${formatNum(d.doc.gross_wt_kg)} kg` : null], ["Incoterm", d.doc.incoterm]] as const).map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="font-mono">{v ?? <span className="text-muted-foreground">not found</span>}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}

          <div aria-live="polite" className="mt-8">
            {mismatches && (
              <div data-testid="findings">
                <h2 className="text-[18px] font-medium">{mismatches.length === 0 ? (both ? "Everything agrees" : "No problems so far") : `${mismatches.length} thing${mismatches.length > 1 ? "s" : ""} to fix`}</h2>
                {!both && <p className="mt-1 text-[13px] text-muted-foreground">Add the {slots.invoice.result ? "packing list" : "invoice"} to compare all three.</p>}
                {mismatches.length === 0 && both && (
                  <p className="mt-3 inline-flex items-center gap-2 text-[14px] text-[var(--good)]"><CheckCircle2 className="size-4" /> HS code, quantity, weights and values match across both documents and your shipment.</p>
                )}
                <ul className="mt-4 grid gap-3">
                  {mismatches.map((m) => (
                    <li key={m.id} data-finding={m.id} className={cn("border-l-2 bg-surface px-4 py-3.5", m.severity === "block" ? "border-[var(--risk)]" : "border-[var(--warn)]")}>
                      <p className="flex items-center gap-2 text-[15px] font-medium"><AlertTriangle className={cn("size-4", m.severity === "block" ? "text-[var(--risk)]" : "text-[var(--warn)]")} strokeWidth={1.75} aria-hidden />{m.title}</p>
                      <p className="mt-1 max-w-[62ch] text-[13px] leading-5 text-muted-foreground">{m.message}</p>
                      <ul className="mt-2.5 flex flex-wrap gap-2 font-mono text-[12px]">
                        {m.values.map((v, i) => <li key={i} className="border border-hairline px-2 py-1"><span className="text-muted-foreground">{v.source}:</span> {v.value}</li>)}
                      </ul>
                      <p className="mt-2.5 text-[13px]"><span className="font-medium">Fix: </span><span className="text-muted-foreground">{m.fix}</span></p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <Link href={`/ship/${ship.id}`} className="mt-8 inline-flex items-center gap-1.5 text-[14px] underline decoration-hairline-strong underline-offset-4 hover:decoration-foreground">Back to this shipment&apos;s pack <ArrowRight className="size-3.5" /></Link>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="border border-hairline bg-surface p-5">
            <HowTo
              compact
              title="How to use this page"
              steps={[
                { title: "Pick the shipment", do: "Choose the shipment these documents belong to.", see: "its HS code, quantity and FOB value under the picker." },
                { title: "Add both PDFs", do: "Drop the invoice and packing list, or press Use demo files with mistakes.", see: "the fields we read from each, marked “read by AI”." },
                { title: "Fix what's flagged", do: "Read each finding: the values that disagree and how to fix them.", see: "3 findings for the demo set, none for the correct set." },
              ]}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
