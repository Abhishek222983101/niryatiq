"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Download, ExternalLink, FileSpreadsheet, FileText, Lock } from "lucide-react";
import { btn, Chip, EmptyState, ErrorState, Hash, Panel, Skeleton, StatusMark } from "@/components/kit";
import { cn } from "@/lib/utils";
import { nq, errorCopy } from "@/lib/ui/api";
import { NqError } from "@/lib/ui/nq";
import { invalidate, useLive } from "@/lib/ui/live";
import { GEN_NAMES, factLabel } from "@/lib/ui/facts";
import { fmtFact } from "@/lib/ui/fact-format";
import { fmtBytes, plural, CHA_NAME } from "@/lib/ui/format";
import type { Action, GeneratedDocument } from "@/lib/ui/types";
import { WorkspaceProvider, useWorkspace } from "./useWorkspace";
import { useShell } from "./providers";
import { ReadinessChip } from "./Readiness";
import { TOUR_EVENT } from "@/components/guide/tour";

/** What the clerk writes (T3, LANE-NOTES): nine documents, plus the bill of exchange draft when the shipment is paid by letter of credit. */
const BASE_KINDS = ["CI", "PL_PDF", "PL_XLSX", "SI", "CHA_SHEET", "GST_ENDORSE", "SCHEME_DECL", "COO_DATA", "SHIP_ADVICE"];
const KEYS = ["ship", "matrix", "findings", "docs", "actions", "pack", "exchange"];

export function PackPage({ shipmentRef }: { shipmentRef: string }) {
  return <WorkspaceProvider shipmentRef={shipmentRef}><Pack /></WorkspaceProvider>;
}

function Pack() {
  const w = useWorkspace();
  const { requireOwner } = useShell();
  const [gen, setGen] = useState(false);
  const pack = useLive(`pack-${w.ref}`, () => nq.shipments.pack(w.ref), gen ? 900 : 4000);
  const exch = useLive(`exchange-${w.ref}`, () => nq.shipments.exchange(w.ref).catch((e) => { if (e instanceof NqError && (e.code === "E_NOT_FOUND" || e.status === 404)) return null; throw e; }), 4000);
  const [blocked, setBlocked] = useState<{ ruleId: string; message: string; findingId: string }[] | null>(null);
  const [building, setBuilding] = useState(false);
  const [sending, setSending] = useState(false);

  const d = w.detail.data;
  const docs: GeneratedDocument[] = pack.data ?? [];
  const status = d?.shipment.status;
  const nOpen = d?.readiness.blockers.length ?? 0;
  const hasLc = Boolean(w.matrix.data?.truth?.["ref.lc_no"]?.value) || docs.some((g) => g.genKind === "BOE_DRAFT");
  const KINDS = hasLc ? [...BASE_KINDS, "BOE_DRAFT"] : BASE_KINDS;
  const done = KINDS.every((k) => docs.some((g) => g.genKind === k));
  const generating = (gen && !done) || (docs.length > 0 && !done);

  const generate = async () => {
    setBlocked(null); setGen(true);
    try { await nq.shipments.generatePack(w.ref); invalidate(`pack-${w.ref}`); }
    catch (e) {
      setGen(false);
      if (e instanceof NqError && e.code === "E_BLOCKERS_OPEN") setBlocked(((e.details as { blockers?: typeof blocked })?.blockers) ?? []);
      else toast.error(errorCopy(e));
    }
  };
  const buildEx = async () => { setBuilding(true); try { await nq.shipments.buildExchange(w.ref); for (const k of KEYS) invalidate(`${k}-${w.ref}`); } catch (e) { toast.error(errorCopy(e)); } finally { setBuilding(false); } };

  const handoff: Action | undefined = (w.actions.data ?? []).find((a) => a.type === "handoff_exchange");
  const approve = async () => {
    if (!handoff || !(await requireOwner())) return;
    setSending(true);
    try { await nq.actions.approve(handoff.id, "app"); for (const k of KEYS) invalidate(`${k}-${w.ref}`); invalidate("ships"); toast.success("Sent to Kumar Clearing. The facts are locked."); }
    catch (e) { toast.error(errorCopy(e)); for (const k of KEYS) invalidate(`${k}-${w.ref}`); } finally { setSending(false); }
  };
  const sent = handoff?.status === "executed";
  useEffect(() => {
    const h = (e: Event) => { if ((e as CustomEvent).detail?.kind === "pack" && !docs.length && !gen) void generate(); };
    window.addEventListener(TOUR_EVENT, h);
    return () => window.removeEventListener(TOUR_EVENT, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docs.length, gen]);
  const truth = w.matrix.data?.truth ?? {};
  const ccy = (truth["totals.currency"]?.value as string | undefined) ?? "USD";
  const checked = docs.reduce((a, g) => a + (g.valueCheck?.checked ?? 0), 0);
  const diffs = docs.reduce((a, g) => a + (g.valueCheck?.differences ?? 0), 0);

  if (w.detail.error && !d) return <div className="mx-auto max-w-[1440px] px-4 py-10 md:px-8"><ErrorState what="the pack" error={w.detail.error} onRetry={() => void w.detail.refresh()} /></div>;
  if (!d) return <div className="mx-auto max-w-[1440px] space-y-3 px-4 py-8 md:px-8"><Skeleton className="h-9 w-64" /><Skeleton className="h-72 w-full" /></div>;

  const rows: [string, string][] = ([
    ["Recipient", `${CHA_NAME} (CHA)`], ["Shipment", d.shipment.ref], ["Invoice number", fmtFact("ref.invoice_no", truth["ref.invoice_no"]?.value)],
    ["Quantity", `${fmtFact("totals.qty", truth["totals.qty"]?.value)} pieces`], ["Gross weight", `${fmtFact("totals.gross_kg", truth["totals.gross_kg"]?.value)} kg`],
    ["Invoice value", fmtFact("totals.amount", truth["totals.amount"]?.value, ccy)], ["HS code", fmtFact("lines[0].hs_code", truth["lines[0].hs_code"]?.value)],
    ["Schemes", fmtFact("comp.schemes", truth["comp.schemes"]?.value) || "RoSCTL, drawback"],
  ] as [string, string][]).filter(([, v]) => v && !/^(undefined| pieces| kg)$/.test(v.trim()));

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-4 md:px-8 md:pt-5" data-testid="pack-page">
      <Link href={`/app/s/${w.ref}`} className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-[3px] px-2 text-[13px] text-muted-ink hover:bg-surface-2 hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> {w.ref} workspace</Link>
      <div className="mb-5 mt-0.5 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[22px] font-medium leading-8 tracking-[-0.01em] md:text-[26px]">Pack for <span className="font-mono text-[20px] md:text-[22px]">{w.ref}</span></h1>
        <ReadinessChip row={{ status: d.shipment.status, readiness: d.readiness }} className="h-7" />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-5">
          <Panel title="Documents" right={docs.length ? <span className="text-[12.5px] text-muted-foreground">{docs.length} of {KINDS.length}</span> : undefined}>
            {!docs.length && !generating ? (
              nOpen > 0 && !blocked ? (
                <div data-testid="pack-gated" className="space-y-3">
                  <p className="text-[14.5px] leading-6">The pack is written from the verified record, so it waits until nothing blocks. {plural(nOpen, "blocker")} {nOpen === 1 ? "is" : "are"} still open.</p>
                  <button type="button" data-testid="generate-pack" onClick={() => void generate()} aria-disabled className={cn(btn.primary, "opacity-60")}>Generate the pack ({nOpen} blockers open)</button>
                </div>
              ) : blocked ? null : (
                <div className="space-y-3">
                  <p className="text-[14.5px] leading-6">Nothing blocks. NiryatIQ writes {KINDS.length} documents from the verified record, then checks each value against it.</p>
                  <button type="button" data-testid="generate-pack" onClick={() => void generate()} className={btn.primary}>Generate the pack</button>
                </div>
              )
            ) : null}
            {blocked && (
              <div role="alert" data-testid="blocker-list" className="rounded-[8px] border border-risk/30 bg-risk-soft p-4">
                <p className="text-[14.5px] font-medium">Fix the blockers first</p>
                <ul className="mt-2 space-y-1.5">{blocked.map((b) => <li key={b.findingId} className="text-[13.5px]"><span className="mr-2 rounded-[3px] bg-surface px-1 font-mono text-[11.5px] text-risk">{b.ruleId}</span>{b.message}</li>)}</ul>
                <Link href={`/app/s/${w.ref}?tab=findings`} className={cn(btn.secondary, "mt-3")}>Go to the findings</Link>
              </div>
            )}
            {(docs.length > 0 || generating) && (
              <ol data-testid="pack-list" className="space-y-2">
                {KINDS.map((k) => {
                  const g = docs.find((x) => x.genKind === k);
                  const Icon = k === "PL_XLSX" ? FileSpreadsheet : FileText;
                  return (
                    <li key={k} data-testid={`pack-item-${k}`} data-state={g ? "done" : "working"} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[8px] border px-3.5 py-2.5", g ? "border-hairline bg-surface" : "border-dashed border-hairline-strong bg-surface-2/40")}>
                      <StatusMark state={g ? "done" : generating ? "working" : "idle"} size={16} />
                      {g && k !== "PL_XLSX" && /* eslint-disable-next-line @next/next/no-img-element -- cached page preview from the API */ <img src={nq.documents.pageUrl(g.documentId, 1)} alt="" loading="lazy" className="h-10 w-7 rounded-[2px] border border-hairline object-cover object-top" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
                      <Icon className="size-4 text-muted-foreground" aria-hidden />
                      <div className="min-w-0 flex-1"><p className="text-[14px] font-medium">{GEN_NAMES[k]}</p><p className="truncate font-mono text-[11.5px] text-muted-foreground">{g ? `${g.fileName} · v${g.version}` : "Writing…"}</p></div>
                      {g?.valueCheck && <Chip tone={g.valueCheck.differences ? "risk" : "good"} className="h-6 text-[11.5px]" title={`${g.valueCheck.checked} values compared with the truth record`}>{g.valueCheck.differences ? plural(g.valueCheck.differences, "difference") : "0 differences"}</Chip>}
                      {g && <div className="flex gap-1"><a href={nq.documents.fileUrl(g.documentId)} target="_blank" rel="noreferrer" className={btn.small}><ExternalLink className="size-3.5" aria-hidden />Open</a><a href={nq.documents.fileUrl(g.documentId)} download className={btn.small}><Download className="size-3.5" aria-hidden />Download</a></div>}
                    </li>
                  );
                })}
              </ol>
            )}
            {done && checked > 0 && (
              <div data-testid="value-check" className={cn("mt-4 flex flex-wrap items-center gap-3 rounded-[8px] px-3.5 py-3", diffs ? "bg-risk-soft" : "bg-good-soft")} role="status">
                <StatusMark state={diffs ? "failed" : "done"} size={18} />
                <p className="text-[14px]"><span className="font-medium">{diffs ? plural(diffs, "difference") : "0 differences"}</span> <span className="text-muted-ink">· {checked} values in these documents compared with the truth record</span></p>
              </div>
            )}
            {done && checked === 0 && <p data-testid="value-check-missing" className="mt-4 rounded-[8px] bg-surface-2 px-3.5 py-3 text-[13.5px] text-muted-ink" role="status">The value check result is not reported yet, so we show no figure rather than guess.</p>}
            {docs.some((g) => g.needsRegen) && <p role="alert" className="mt-3 text-[13.5px] text-warn">Facts changed since this version. Generate again to refresh the pack.</p>}
            {done && !docs.some((g) => g.needsRegen) && status !== "handed_off" && <div className="mt-3"><button type="button" onClick={() => void generate()} className={btn.ghost}>Generate again</button></div>}
          </Panel>

          {done && (
            <Panel title="Exchange package" right={exch.data ? <Chip tone="good" className="h-5 text-[11px]">v{exch.data.version}</Chip> : undefined}>
              {!exch.data ? (
                <div className="space-y-3"><p className="text-[14.5px] leading-6">One structured package for the CHA: every document, the codes, and a link to the evidence for each shipping-bill field.</p><button type="button" data-testid="build-exchange" disabled={building} onClick={() => void buildEx()} className={btn.secondary}>{building ? "Building…" : "Build the Exchange package"}</button></div>
              ) : (
                <div data-testid="exchange-card" className="space-y-3">
                  <ul className="divide-y divide-hairline rounded-[8px] border border-hairline text-[13px]">{exch.data.manifest.files.map((f) => <li key={f.name} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2"><span className="truncate font-mono text-[12px]">{f.name}</span><span className="flex items-center gap-3 text-muted-foreground"><span>{fmtBytes(f.bytes)}</span><Hash value={f.sha256} a={8} b={6} /></span></li>)}</ul>
                  <div className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
                    <p className="text-muted-ink">{exch.data.manifest.sbFields ? `${exch.data.manifest.sbFieldsWithEvidence} of ${exch.data.manifest.sbFields} shipping-bill fields link to evidence · ` : ""}schema {exch.data.manifest.schema ?? "exchange.v1"}</p>
                    <a href={exch.data.downloadUrl} className={btn.small}><Download className="size-3.5" aria-hidden />Download the zip</a>
                  </div>
                </div>
              )}
            </Panel>
          )}
        </div>

        <aside className="xl:sticky xl:top-[108px]" aria-label="Handoff">
          <Panel title="Confirm before you send" id="handoff-sheet">
            {!exch.data ? <EmptyState title="Nothing to send yet" className="border-0 bg-transparent p-2">Generate the pack and build the Exchange package. The handoff sheet appears here with every value.</EmptyState> : (
              <div data-testid="handoff-sheet" className="space-y-4">
                <p className="text-[13.5px] leading-6 text-muted-ink">This is exactly what Kumar Clearing receives. Read it as you would a payee name before paying.</p>
                <dl className="divide-y divide-hairline rounded-[8px] border border-hairline">
                  {rows.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4 px-3.5 py-2 text-[13.5px]"><dt className="text-muted-ink">{k}</dt><dd className="min-w-0 text-right font-mono text-[13px] font-medium">{v}</dd></div>)}
                </dl>
                <p className="text-[12.5px] text-muted-foreground">What changed since the last version: {exch.data.version > 1 ? `see the timeline for v${exch.data.version - 1} to v${exch.data.version}.` : "nothing, this is the first version."}</p>
                {sent ? (
                  <div role="status" data-testid="handoff-sent" className="stamp-in flex items-start gap-2.5 rounded-[8px] bg-good-soft px-3.5 py-3 text-[14px]"><Lock className="mt-0.5 size-4 shrink-0 text-good" aria-hidden /><p><span className="font-medium text-good">Sent to Kumar Clearing</span> · facts locked at v{exch.data.version}. Next: the CHA&apos;s checklist comes back and is checked here.</p></div>
                ) : handoff ? (
                  <button type="button" data-testid="handoff-approve" disabled={sending} onClick={() => void approve()} className={cn(btn.primary, "w-full")}>{sending ? "Sending…" : "Approve and send to Kumar Clearing"}</button>
                ) : <p className="text-[13px] text-muted-ink">Preparing the approval…</p>}
              </div>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
void factLabel;
