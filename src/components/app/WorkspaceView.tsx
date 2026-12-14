"use client";
import Link from "next/link";
import { BorderBeam } from "@/components/ui/border-beam";
import { useEffect, useRef, useState } from "react";
import { useMedia } from "@/lib/ui/live";
import { ArrowLeft, Plus, UploadCloud, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn, Chip, DataTag, EmptyState, ErrorState, Tabs } from "@/components/kit";
import { fmtDate, fmtDateTime, plural } from "@/lib/ui/format";
import { STAGE_NAMES } from "@/lib/ui/facts";
import { WorkspaceProvider, useWorkspace, TABS, type Tab } from "./useWorkspace";
import { useShell } from "./providers";
import { ReadinessCard } from "./ReadinessCard";
import { ReadinessChip } from "./Readiness";
import { LiveDesk, deskRow } from "./LiveDesk";
import { DropZone, UploadQueue, useUploads } from "./DropZone";
import { DocRow } from "./DocRow";
import { TruthMatrix } from "./TruthMatrix";
import { FindingsTab } from "./FindingsTab";
import { EvidenceDrawer } from "./EvidenceDrawer";
import { PhoneMirror } from "./PhoneMirror";
import { ActionCards } from "./ActionCards";
import { TOUR_EVENT } from "@/components/guide/tour";

export function WorkspaceView({ shipmentRef }: { shipmentRef: string }) {
  return <WorkspaceProvider key={shipmentRef} shipmentRef={shipmentRef}><Workspace /></WorkspaceProvider>;
}

function Workspace() {
  const w = useWorkspace();
  const { ships, setStage } = useShell();
  const u = useUploads(w.ref);
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const depth = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const [cardOut, setCardOut] = useState(false);
  const desk = useMedia("(min-width: 1024px)");
  const wide = useMedia("(min-width: 1700px)");

  const d = w.detail.data;
  useEffect(() => { setStage(d?.shipment.stage ?? null); return () => setStage(null); }, [d?.shipment.stage, setStage]);
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    // the compact bar appears once the full card has scrolled up out of view (the sentinel sits just below the card)
    const io = new IntersectionObserver(([e]) => setCardOut(!e.isIntersecting && e.boundingClientRect.top < 120), { rootMargin: "-100px 0px 0px 0px" });
    io.observe(el); return () => io.disconnect();
  }, [d]);
  void ships;
  // tour: "Show the packing list weight" opens that cell's source. If the matrix is still loading, the request waits for it.
  const openEv = w.openEvidence, matrixData = w.matrix.data;
  const wantEv = useRef(false);
  useEffect(() => {
    const run = () => {
      if (!wantEv.current || !matrixData) return;
      const doc = matrixData.documents.find((x) => x.docType === "PL") ?? matrixData.documents[0];
      const c = doc && matrixData.cells["totals.gross_kg"]?.[doc.id];
      if (doc && c) { wantEv.current = false; openEv(doc.id, c.observationId, "totals.gross_kg"); }
    };
    const h = (e: Event) => { if ((e as CustomEvent).detail?.kind === "evidence") { wantEv.current = true; run(); } };
    window.addEventListener(TOUR_EVENT, h);
    run();
    return () => window.removeEventListener(TOUR_EVENT, h);
  }, [openEv, matrixData]);

  if (w.detail.error && !d) {
    const nf = w.detail.error.code === "E_NOT_FOUND";
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-10 md:px-8">
        {nf ? <EmptyState title={`We couldn't find ${w.ref}`} action={<Link href="/app" className={btn.primary}>Back to the register</Link>}>Check the reference, or open it from the register.</EmptyState>
          : <ErrorState what="the workspace" error={w.detail.error} onRetry={() => void w.detail.refresh()} />}
      </div>
    );
  }
  if (!d) return <div className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-8"><div className="h-[60vh] animate-pulse rounded-[10px] bg-surface-2/60" aria-busy="true" data-testid="workspace-loading" /></div>;

  const docs = w.docs.data ?? [];
  const noDocs = docs.length === 0 && (d.shipment.documentCount ?? 0) === 0;
  const open = (w.findings.data ?? []).filter((f) => f.status === "open");
  const truth = w.matrix.data?.truth ?? {};
  const val = (k: string) => truth[k]?.value as string | undefined;
  const route = [val("ship.port_loading"), val("ship.port_discharge") ?? d.shipment.destination?.portCode].filter(Boolean);
  const attention = Object.keys(w.matrix.data?.cells ?? {}).filter((k) => Object.values(w.matrix.data!.cells[k]).some((c) => c.verdict === "mismatch" || c.verdict === "close") && !Object.values(w.matrix.data!.cells[k]).every((c) => c.after)).length;
  const tabs = [
    { id: "matrix", label: "Matrix", count: attention || undefined, testid: "tab-matrix" },
    { id: "findings", label: "Findings", count: open.length, testid: "tab-findings", alert: open.some((f) => f.severity === "blocker") },
    { id: "documents", label: "Documents", count: Math.max(docs.length, d.shipment.documentCount ?? 0), testid: "tab-documents" },
    { id: "timeline", label: "Timeline", count: w.events.length || undefined, testid: "tab-timeline" },
  ];

  /* desk and deadlines: in the rail on a wide screen, below the work on a phone */
  const extras = (
    <>
      <LiveDesk compact={!desk} />
    </>
  );

  const onDrop = (e: React.DragEvent) => { e.preventDefault(); depth.current = 0; setDrag(false); u.add(Array.from(e.dataTransfer.files)); };

  return (
    <div className="relative" data-testid="workspace" data-ref={w.ref}
      onDragEnter={(e) => { if (e.dataTransfer.types.includes("Files")) { depth.current++; setDrag(true); } }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
      onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDrag(false); }}
      onDrop={onDrop}>
      <input ref={input} type="file" multiple hidden data-testid="drop-input" accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png,.webp,.eml" onChange={(e) => { u.add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      {drag && <div aria-hidden className="pointer-events-none fixed inset-3 z-30 flex items-center justify-center rounded-[14px] border-2 border-dashed border-signal bg-bg/80 text-[17px] font-medium text-signal backdrop-blur-sm"><UploadCloud className="mr-2 size-6" /> Drop to add to {w.ref}</div>}

      {/* mobile: compact readiness bar once the full card scrolls out */}
      {cardOut && (
        <div className="sticky top-[96px] z-30 border-b border-hairline bg-bg/95 px-4 py-2 backdrop-blur lg:hidden" data-testid="readiness-bar">
          <div className="flex items-center justify-between gap-3"><ReadinessChip row={{ status: d.shipment.status, readiness: d.readiness }} /><button type="button" onClick={() => w.setTab("findings")} className="text-[13px] text-signal">{d.readiness.blockers.length ? "Resolve" : "Details"}</button></div>
        </div>
      )}

      {w.evidence && !wide && <button type="button" aria-label="Close the source" tabIndex={-1} onClick={w.closeEvidence} className="fixed inset-0 z-40 cursor-default bg-ink/10 lg:top-[96px]" data-testid="evidence-backdrop" />}
      <div inert={!!w.evidence && !wide} className={cn("mx-auto w-full max-w-[1440px] px-4 pb-16 pt-4 transition-[padding] duration-200 md:px-8 md:pt-5", w.evidence && wide && "pr-[472px]")}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:mb-5">
          <div className="min-w-0">
            <Link href="/app" data-testid="back-register" className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-[3px] px-2 text-[13px] text-muted-ink hover:bg-surface-2 hover:text-ink"><ArrowLeft className="size-4" aria-hidden /> Register</Link>
            <h1 className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-[22px] font-medium leading-8 tracking-[-0.01em] md:text-[26px]"><span className="font-mono text-[20px] md:text-[22px]" data-testid="ws-ref">{d.shipment.ref}</span><span className="text-balance">{d.shipment.buyer?.name ?? d.shipment.title}</span></h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13.5px] text-muted-ink">
              {route.length === 2 && <span className="font-mono text-[12.5px]">{route[0]} → {route[1]}</span>}
              {d.shipment.mode && <span>{d.shipment.mode === "SEA" ? "Sea" : "Air"}</span>}
              {val("ship.etd") && <span>ETD {fmtDate(val("ship.etd"))}</span>}
              <span>Stage {d.shipment.stage} {STAGE_NAMES[d.shipment.stage]}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ReadinessChip row={{ status: d.shipment.status, readiness: d.readiness }} className="h-7" />
            {!noDocs && <button type="button" data-testid="add-docs" onClick={() => input.current?.click()} className={btn.secondary}><Plus className="size-4" aria-hidden /> Add documents</button>}
          </div>
        </div>

        {!noDocs && <Journey status={d.shipment.status} open={d.readiness.blockers.length} total={Math.max(d.readiness.blockers.length, open.length)} refName={w.ref} onFix={() => w.setTab("findings")} />}

        <div className="grid items-start gap-5 lg:grid-cols-[296px_minmax(0,1fr)]">
          <aside className="space-y-3 lg:sticky lg:top-[84px]" aria-label="Status">
            <ReadinessCard onAdd={() => input.current?.click()} compact={!desk} />
            <div ref={sentinel} aria-hidden className="h-px" />
            <ActionCards />
            {desk && extras}
          </aside>

          <div className="min-w-0 space-y-4">
            {noDocs && !w.docs.loading ? (
              <>
                <DropZone u={u} big inputRef={input} />
                <UploadQueue u={u} />
              </>
            ) : (
              <>
                <UploadQueue u={u} />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Tabs label="Workspace sections" tabs={tabs} value={w.tab} onChange={(t) => w.setTab(t as Tab)} />
                  <DataTag kind="live" at={w.matrix.updatedAt} stale={w.matrix.stale || w.detail.stale} />
                </div>
                <div role="tabpanel" aria-label={w.tab} data-testid={`panel-${w.tab}`}>
                  {w.tab === "matrix" && <TruthMatrix />}
                  {w.tab === "findings" && <FindingsTab />}
                  {w.tab === "documents" && <DocumentsTab />}
                  {w.tab === "timeline" && <TimelineTab />}
                </div>
              </>
            )}
            {!desk && <div className="space-y-3 pt-2">{extras}</div>}
          </div>
        </div>
      </div>
      <EvidenceDrawer />
      <PhoneMirror />
    </div>
  );
}

function DocumentsTab() {
  const w = useWorkspace();
  const { ships } = useShell();
  const docs = w.docs.data ?? [];
  if (w.docs.error && !w.docs.data) return <ErrorState what="the documents" error={w.docs.error} onRetry={() => void w.docs.refresh()} />;
  return (
    <ul data-testid="documents-list" className="divide-y divide-hairline overflow-hidden rounded-[12px] border border-hairline bg-surface">
      {docs.map((d) => <DocRow key={d.id} d={d} ships={ships.data} compact={false} inShipment onOpen={d.status === "read" || d.status === "checked" ? () => w.openEvidence(d.id) : undefined} />)}
    </ul>
  );
}

function TimelineTab() {
  const w = useWorkspace();
  const rows = [...w.events].reverse();
  if (!rows.length) return <EmptyState title="Nothing has happened yet">Every read, check, decision and send is logged here, with who did it.</EmptyState>;
  return (
    <ol data-testid="timeline" className="relative space-y-0 border-l border-hairline-strong pl-5">
      {rows.map((e) => {
        const r = deskRow(e);
        return (
          <li key={e.seq} className="relative pb-4">
            <span className={cn("absolute -left-[26px] top-[7px] size-2 rounded-full border-2 border-bg", e.actor.kind === "user" ? "bg-signal" : e.actor.kind === "agent" ? "bg-ink" : "bg-muted-foreground")} aria-hidden />
            <p className="text-[14px] leading-6"><span className="font-medium">{r?.who ?? e.actor.id}</span> <span className="text-muted-ink">{r?.text ?? e.type.replace(/[._]/g, " ")}</span></p>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground"><time dateTime={e.at}>{fmtDateTime(e.at)}</time><Chip className="h-5 text-[11px]">{e.type}</Chip></p>
          </li>
        );
      })}
    </ol>
  );
}
void plural; void TABS;


/** Where this shipment is, in four steps, with the current one lit. Each step is also the shortcut to where it is done. */
const AFTER_GO = ["pack_ready", "handed_off", "cha_back", "cleared", "shipped", "realising", "closed"];
function Journey({ status, open, refName, onFix }: { status: string; open: number; total: number; refName: string; onFix: () => void }) {
  const fixed = status === "go" || AFTER_GO.includes(status);
  const packed = AFTER_GO.includes(status);
  const handed = AFTER_GO.slice(1).includes(status);
  const steps = [
    { id: "read", label: "Papers read", done: status !== "intake" && status !== "draft", sub: "every value with its source" },
    { id: "fix", label: fixed ? "Problems fixed" : `Fix ${open} ${open === 1 ? "problem" : "problems"}`, done: fixed, sub: fixed ? "every blocker decided" : "accept or override each one", onClick: onFix },
    { id: "pack", label: "Pack written", done: packed, sub: "10 documents from one record", href: `/app/s/${refName}/pack` },
    { id: "hand", label: "Handed to the CHA", done: handed, sub: "one signed package", href: `/app/s/${refName}/pack` },
  ];
  const cur = steps.findIndex((x) => !x.done);
  return (
    <ol data-testid="desk-journey" className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="Where this shipment is">
      {steps.map((st, i) => {
        const on = i === cur;
        const body = (
          <>
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-[12.5px] font-medium", st.done ? "border-good/50 bg-good-soft text-good" : on ? "border-brand bg-brand text-brand-ink" : "border-hairline-strong text-muted-ink")}>
              {st.done ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className={cn("block truncate text-[14.5px] font-medium", !st.done && !on && "text-muted-ink")}>{st.label}</span>
              <span className="block truncate text-[12.5px] text-muted-ink">{st.sub}</span>
            </span>
            {on && <BorderBeam size={90} duration={6} />}
          </>
        );
        const cls = cn("relative flex w-full items-center gap-3 rounded-[12px] border px-3.5 py-3 text-left transition-colors", on ? "border-brand/50 bg-brand-soft" : "border-hairline bg-surface", (st.onClick || st.href) && "hover:border-ink/40");
        return (
          <li key={st.id} data-state={st.done ? "done" : on ? "current" : "next"} data-testid={`journey-${st.id}`}>
            {st.onClick ? <button type="button" onClick={st.onClick} className={cls}>{body}</button> : st.href && (st.done || on) ? <Link href={st.href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>}
          </li>
        );
      })}
    </ol>
  );
}
