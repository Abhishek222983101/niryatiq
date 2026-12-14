"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, History, X } from "lucide-react";
import { toast } from "sonner";
import type { Evidence, Observation } from "@/lib/core/types";
import { cn } from "@/lib/utils";
import { btn, Chip, ErrorState, Skeleton } from "@/components/kit";
import { nq, errorCopy } from "@/lib/ui/api";
import { invalidate, useLive } from "@/lib/ui/live";
import { docName, factLabel } from "@/lib/ui/facts";
import { fmtFact, isCode, isNumeric } from "@/lib/ui/fact-format";
import { ago } from "@/lib/ui/format";
import { revealWithin } from "@/lib/ui/scroll";
import type { DocText } from "@/lib/ui/types";
import { VerdictLabel } from "./Verdict";

/** The matrix re-renders when the drawer opens, so remember the last focused matrix cell by its test id (focus goes back there on close). */
let lastCell: string | undefined;
if (typeof document !== "undefined") document.addEventListener("focusin", (e) => { const t = (e.target as HTMLElement | null)?.dataset?.testid; if (t?.startsWith("cell-")) lastCell = t; });
import { useWorkspace } from "./useWorkspace";

const COLS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const colIdx = (a1: string) => COLS.indexOf(a1.replace(/\d+/g, "")[0]);
const rowNo = (a1: string) => Number(a1.replace(/\D+/g, ""));

/** Overlay box in % of the page, from the evidence box and the page size (D-F31). Points for PDFs, pixels for images. */
export function boxStyle(b: [number, number, number, number], page: { w: number; h: number }) {
  return { left: `${(b[0] / page.w) * 100}%`, top: `${(b[1] / page.h) * 100}%`, width: `${((b[2] - b[0]) / page.w) * 100}%`, height: `${((b[3] - b[1]) / page.h) * 100}%` };
}

function PageViewer({ docId, text, evs, selected, pageNo, onSelect }: { docId: string; text: DocText; evs: { obs: Observation; ev: Extract<Evidence, { kind: "pdf" | "image" }> }[]; selected: string | null; pageNo: number; onSelect: (id: string) => void }) {
  const pg = text.pages.find((p) => p.n === pageNo) ?? text.pages[0];
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const size = pg.widthPt && pg.heightPt ? { w: pg.widthPt, h: pg.heightPt } : pg.widthPx && pg.heightPx ? { w: pg.widthPx, h: pg.heightPx } : nat;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = box.current; const sc = el?.closest<HTMLElement>("[data-evidence-scroll]"); if (el && sc) revealWithin(sc, el, { center: true }); }, [selected, pageNo, size]);
  return (
    <div className="relative overflow-hidden rounded-[6px] border border-hairline-strong bg-white" data-testid="evidence-page">
      {/* eslint-disable-next-line @next/next/no-img-element -- the page image is a cached PNG from the API; sizes come from the overlay maths */}
      <img data-testid="evidence-page-img" src={nq.documents.pageUrl(docId, pageNo)} alt={`Page ${pageNo} of the document`} className="block h-auto w-full" onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
      {size && evs.filter((x) => x.ev.page === pageNo).map(({ obs, ev }) => {
        const on = obs.id === selected;
        return (
          <div key={obs.id} ref={on ? box : undefined} onClick={() => !on && onSelect(obs.id)} data-testid={on ? "evidence-box" : undefined} data-obs={obs.id} aria-hidden={!on} role={on ? "img" : undefined} aria-label={on ? `${factLabel(obs.factKey)}: ${obs.raw}` : undefined} style={boxStyle(ev.bbox, size)}
            className={cn("absolute rounded-[2px] transition-colors", on ? "z-10 border-2 border-signal bg-signal/15 shadow-[0_0_0_3px_rgb(29_60_255/0.12)]" : "cursor-pointer border border-ink/25 hover:border-signal/70 hover:bg-signal/5")} />
        );
      })}
    </div>
  );
}

function SheetViewer({ text, ev }: { text: DocText; ev: Extract<Evidence, { kind: "cell" }> | null }) {
  const sheet = ev?.sheet ?? Object.keys(text.cells ?? {})[0];
  const cells = text.cells?.[sheet] ?? {};
  const at = ev?.ref ?? "A1";
  const r0 = rowNo(at), c0 = colIdx(at);
  const rows = Array.from({ length: 11 }, (_, i) => r0 - 5 + i).filter((r) => r >= 1);
  // the label column plus a window around the cited cell, so the cell is always in view
  const cols = Array.from(new Set([0, ...Array.from({ length: 5 }, (_, i) => Math.max(0, Math.min(7, c0 - 3) + i)).filter((c) => c <= 7)])).sort((a, b) => a - b);
  return (
    <div className="overflow-hidden rounded-[6px] border border-hairline-strong bg-white" data-testid="evidence-sheet">
      <p className="border-b border-hairline bg-surface-2 px-3 py-1.5 font-mono text-[11.5px] text-muted-ink">{sheet}{ev ? ` · ${ev.ref}` : ""}</p>
      <div className="scroll-thin overflow-auto" tabIndex={0} role="region" aria-label="Spreadsheet around the cited cell">
        <table className="w-full table-fixed border-collapse font-mono text-[11.5px]">
          <thead><tr><th className="w-9 border border-hairline bg-surface-2" />{cols.map((c) => <th key={c} className="border border-hairline bg-surface-2 px-1 py-0.5 font-normal text-muted-foreground">{COLS[c]}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r}>
                <th scope="row" className="border border-hairline bg-surface-2 px-1 py-0.5 text-right font-normal text-muted-foreground">{r}</th>
                {cols.map((c) => {
                  const a1 = `${COLS[c]}${r}`;
                  const v = cells[a1]?.v ?? "";
                  const on = !!ev && a1 === ev.ref;
                  return <td key={a1} data-testid={on ? `evidence-cell-${a1}` : undefined} data-highlight={on ? "true" : undefined} className={cn("truncate border border-hairline px-1.5 py-1", on && "outline outline-2 -outline-offset-2 outline-signal bg-signal/10 font-semibold", v === "" && "text-muted-foreground/40")} title={v}>{v}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EmailViewer({ text, ev }: { text: DocText; ev: Extract<Evidence, { kind: "email" }> | null }) {
  const lines = text.lines ?? [];
  const from = Math.max(0, (ev?.line ?? 0) - 4), to = Math.min(lines.length, (ev?.line ?? 0) + 5);
  return (
    <ol className="overflow-hidden rounded-[6px] border border-hairline-strong bg-white font-mono text-[12px] leading-[22px]" data-testid="evidence-email">
      {lines.slice(from, to).map((l, i) => {
        const n = from + i, on = ev?.line === n;
        return (
          <li key={n} data-testid={on ? `evidence-email-line-${n}` : undefined} data-highlight={on ? "true" : undefined} className={cn("flex gap-3 px-3", on && "bg-signal/10")}>
            <span className="w-5 shrink-0 select-none text-right text-muted-foreground">{n + 1}</span>
            <span className="min-w-0 whitespace-pre-wrap break-words">{on ? <><span>{l.slice(0, ev!.charStart)}</span><mark className="rounded-[2px] bg-transparent underline decoration-signal decoration-2 underline-offset-4">{l.slice(ev!.charStart, ev!.charEnd)}</mark><span>{l.slice(ev!.charEnd)}</span></> : l || " "}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Click any value and its source slides in: the page with the exact box outlined, the spreadsheet cell, or the email line. */
export function EvidenceDrawer() {
  const w = useWorkspace();
  const ev = w.evidence;
  const doc = (w.docs.data ?? []).find((d) => d.id === ev?.doc);
  const ref = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [pageSel, setPageSel] = useState<{ key: string; n: number } | null>(null);
  const obsList = useLive(ev ? `docobs-${ev.doc}` : null, () => nq.documents.get(ev!.doc), 30000);
  const text = useLive(ev ? `doctext-${ev.doc}` : null, () => nq.documents.text(ev!.doc), 60000);

  const observations = obsList.data?.observations ?? [];
  const selObs: Observation | undefined = observations.find((o) => o.id === ev?.obs) ?? (ev?.fact ? observations.find((o) => o.factKey === ev.fact) : undefined);
  const fact = selObs?.factKey ?? ev?.fact ?? null;
  const evidence = selObs?.evidence[0];
  const wanted = evidence && "page" in evidence ? evidence.page : 1;
  // the page follows the cited box until the person turns the page; a new citation resets it
  const pageKey = `${ev?.doc}|${selObs?.id ?? ev?.fact ?? ""}`;
  const page = pageSel?.key === pageKey ? pageSel.n : wanted;
  const setPage = (n: number) => setPageSel({ key: pageKey, n });

  const hist = useLive(ev && fact ? `facthist-${w.ref}-${fact}` : null, () => nq.shipments.factVersions(w.ref, fact!), 20000);
  const truth = fact ? w.matrix.data?.truth[fact] : undefined;
  const related = (w.findings.data ?? []).filter((f) => fact && f.factKeys.includes(fact));

  // problem cells in matrix order: the "next difference" walk
  const diffs = useMemo(() => {
    const m = w.matrix.data; if (!m) return [] as { doc: string; obs: string | null; fact: string }[];
    const out: { doc: string; obs: string | null; fact: string }[] = [];
    for (const k of m.facts) for (const d of m.documents) { const c = m.cells[k]?.[d.id]; if (c && (c.verdict === "mismatch" || c.verdict === "close")) out.push({ doc: d.id, obs: c.observationId, fact: k }); }
    return out;
  }, [w.matrix.data]);
  const at = diffs.findIndex((x) => x.doc === ev?.doc && (x.obs === ev?.obs || (!ev?.obs && x.fact === ev?.fact)));
  const go = (i: number) => { const x = diffs[(i + diffs.length) % diffs.length]; if (x) w.openEvidence(x.doc, x.obs, x.fact); };

  // focus in, Esc out, focus back to the cell that opened it
  useEffect(() => {
    if (!ev) return;
    opener.current = (document.activeElement as HTMLElement) ?? null;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); w.closeEvidence(); } };
    document.addEventListener("keydown", key);
    const own = opener.current?.dataset.testid;
    const id = own?.startsWith("cell-") ? own : lastCell ?? own;
    return () => {
      document.removeEventListener("keydown", key);
      // the matrix may re-render as the URL changes, so find the opener again by its test id after the next frame
      const back = () => { const o = opener.current; const el = (o && o !== document.body && document.contains(o) && o.dataset.testid === id ? o : null) ?? (id ? document.querySelector<HTMLElement>(`[data-testid="${CSS.escape(id)}"]`) : null) ?? document.querySelector<HTMLElement>("[data-testid^='cell-'][aria-pressed]"); el?.focus(); };
      back(); requestAnimationFrame(() => requestAnimationFrame(back));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!ev]);

  if (!ev) return null;
  const pages = text.data?.pages.length ?? 1;
  const evs = observations.flatMap((o) => o.evidence.filter((e): e is Extract<Evidence, { kind: "pdf" | "image" }> => e.kind === "pdf" || e.kind === "image").map((e) => ({ obs: o, ev: e })));
  const label = fact ? factLabel(fact) : doc ? docName(doc.docType) : "Source";
  const cell = w.matrix.data && fact ? w.matrix.data.cells[fact]?.[ev.doc] : undefined;

  return (
    <aside ref={ref} tabIndex={-1} role="complementary" aria-label={`Source: ${label}`} data-testid="evidence-drawer"
      className="drawer-in-right fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-hairline-strong bg-surface shadow-[-12px_0_40px_rgb(9_9_11/0.10)] outline-none sm:w-[440px] lg:top-[96px]">
      <header className="flex items-start justify-between gap-3 border-b border-hairline px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-medium leading-6">{label}</h2>
          <p className="truncate text-[12.5px] text-muted-ink">{doc ? `${docName(doc.docType)} · ` : ""}<span className="font-mono">{doc?.fileName}</span></p>
        </div>
        <div className="flex items-center gap-0.5">
          {diffs.length > 1 && (
            <>
              <button type="button" data-testid="evidence-prev" onClick={() => go((at < 0 ? 0 : at) - 1)} aria-label="Previous difference" className="inline-flex size-11 items-center justify-center rounded-[3px] hover:bg-surface-2 md:size-9"><ChevronLeft className="size-4" aria-hidden /></button>
              <span className="tabular min-w-[3.2rem] text-center font-mono text-[11.5px] text-muted-ink" aria-live="polite">{at >= 0 ? `${at + 1} of ${diffs.length}` : `${diffs.length} diffs`}</span>
              <button type="button" data-testid="evidence-next" onClick={() => go(at + 1)} aria-label="Next difference" className="inline-flex size-11 items-center justify-center rounded-[3px] hover:bg-surface-2 md:size-9"><ChevronRight className="size-4" aria-hidden /></button>
            </>
          )}
          <button type="button" data-testid="evidence-close" onClick={w.closeEvidence} aria-label="Close the source" className="inline-flex size-11 items-center justify-center rounded-[3px] text-muted-ink hover:bg-surface-2 hover:text-ink md:size-9"><X className="size-4" aria-hidden /></button>
        </div>
      </header>

      <div data-evidence-scroll className="scroll-thin flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {(obsList.loading || text.loading) && <div className="space-y-2" data-testid="evidence-loading"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-72 w-full" /></div>}
        {obsList.error && !obsList.data && <ErrorState what="the source" error={obsList.error} onRetry={() => void obsList.refresh()} />}
        {text.error && !text.data && !obsList.error && <ErrorState what="the page" error={text.error} onRetry={() => void text.refresh()} />}

        {cell && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <VerdictLabel v={cell.after?.reason === "regenerates" ? "match" : cell.verdict} className="text-[13.5px] font-medium" />
            {cell.after?.reason === "regenerates" && <span className="text-[12.5px] text-muted-ink">after the document is regenerated</span>}
            {cell.after?.reason === "source_differs" && <span className="text-[12.5px] text-muted-ink">this source still differs; the truth uses {fmtFact(fact!, cell.after.value)}</span>}
          </div>
        )}

        {text.data && selObs && evidence && (evidence.kind === "pdf" || evidence.kind === "image") && (
          <section aria-label="Page">
            <PageViewer docId={ev.doc} text={text.data} evs={evs} selected={selObs.id} pageNo={page} onSelect={(id) => w.openEvidence(ev.doc, id, observations.find((o) => o.id === id)?.factKey)} />
            {pages > 1 && <div className="mt-2 flex items-center justify-between text-[12.5px] text-muted-ink"><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={btn.small}>Previous page</button>Page {page} of {pages}<button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className={btn.small}>Next page</button></div>}
          </section>
        )}
        {text.data && selObs && evidence?.kind === "cell" && <SheetViewer text={text.data} ev={evidence} />}
        {text.data && selObs && evidence?.kind === "email" && <EmailViewer text={text.data} ev={evidence} />}
        {text.data && !selObs && !obsList.loading && (
          <section aria-label="Document" data-testid="evidence-unavailable">
            {fact && <p className="mb-3 rounded-[6px] bg-v-unavailable-soft px-3 py-2 text-[13.5px] text-muted-ink" role="status">{doc ? docName(doc.docType) : "This document"} doesn&apos;t state {factLabel(fact).toLowerCase()}. {cell?.verdict === "unavailable" ? "That is why it shows as Unavailable." : "No source to show for it."}</p>}
            {(text.data.format === "pdf" || text.data.format === "image") && <PageViewer docId={ev.doc} text={text.data} evs={evs} selected={null} pageNo={page} onSelect={(id) => w.openEvidence(ev.doc, id, observations.find((o) => o.id === id)?.factKey)} />}
            {text.data.format === "xlsx" && <SheetViewer text={text.data} ev={null} />}
            {text.data.format === "email" && <EmailViewer text={text.data} ev={null} />}
          </section>
        )}

        {selObs && (
          <section aria-label="What we read">
            <h3 className="mb-2 text-[13px] font-medium text-muted-foreground">What we read</h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13.5px]">
              <dt className="text-muted-ink">Printed as</dt><dd className="font-mono text-[13px]" data-testid="evidence-raw">{selObs.raw}</dd>
              <dt className="text-muted-ink">Read as</dt><dd className={cn(isNumeric(selObs.factKey) || isCode(selObs.factKey) ? "font-mono text-[13px]" : "")} data-testid="evidence-value">{fmtFact(selObs.factKey, selObs.value) || "—"}</dd>
              <dt className="text-muted-ink">How sure</dt><dd><span className="tabular">{Math.round(selObs.confidence * 100)} %</span> · read by {selObs.readers.map((r) => ({ text: "the text layer", ocr: "OCR", vision: "a vision model", llm: "a language model" }[r])).join(" and ")}</dd>
              <dt className="text-muted-ink">Grounded</dt><dd>{selObs.grounded ? "Yes, found in the document" : <span className="text-risk">No. Not found in the printed text, so it is never verified by itself.</span>}</dd>
            </dl>
            {selObs.alt && (
              <div className="mt-3 rounded-[6px] bg-v-close-soft px-3 py-2.5 text-[13.5px]" role="status">
                <p className="font-medium text-v-close">Two readers disagree on this scan.</p>
                <p className="mt-1 text-muted-ink">{selObs.readers[0] === "ocr" ? "OCR" : "Vision"} read <span className="font-mono">{selObs.raw}</span>; {selObs.alt.reader === "ocr" ? "OCR" : "the vision model"} read <span className="font-mono">{selObs.alt.raw}</span>. Check the box on the page, then confirm the right one in Findings.</p>
              </div>
            )}
          </section>
        )}

        {fact && (
          <section aria-label="Truth record">
            <h3 className="mb-2 text-[13px] font-medium text-muted-foreground">Truth record</h3>
            {truth ? (
              <p className="text-[14px]"><span className={cn(isNumeric(fact) || isCode(fact) ? "font-mono text-[13px]" : "")} data-testid="evidence-truth">{fmtFact(fact, truth.value)}</span> <Chip tone={truth.status === "verified" || truth.status === "locked" ? "good" : "neutral"} className="ml-1.5 h-5 text-[11px]">{truth.status === "verified" ? "Verified" : truth.status === "locked" ? "Locked in a handed-off pack" : "Proposed"}</Chip></p>
            ) : <p className="text-[13.5px] text-muted-ink">No value in the truth record yet.</p>}
            {hist.data && hist.data.length > 1 && (
              <div className="mt-3" data-testid="fact-history">
                <h4 className="mb-1.5 flex items-center gap-1.5 text-[12.5px] text-muted-ink"><History className="size-3.5" aria-hidden /> History</h4>
                <ol className="space-y-1.5">
                  {hist.data.map((v, i) => (
                    <li key={v.version} className="flex items-center justify-between gap-3 text-[13px]">
                      <span><span className="font-mono text-[11.5px] text-muted-foreground">v{v.version}</span> <span className={cn(isNumeric(fact) ? "tabular" : "")}>{fmtFact(fact, v.value)}</span> <span className="text-muted-foreground">· {v.changedBy ?? "read"} · {ago(v.at)}</span></span>
                      {i > 0 && w.detail.data?.shipment.status !== "handed_off" && <button type="button" data-testid={`restore-v${v.version}`} className={btn.small} onClick={async () => { try { await nq.shipments.restoreFact(w.ref, fact, v.version); toast.success(`Restored version ${v.version}`); for (const k of ["ship", "matrix", "findings", "facthist", "actions"]) invalidate(`${k}-${w.ref}`); } catch (e) { toast.error(errorCopy(e)); } }}>Restore</button>}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        )}

        {related.length > 0 && (
          <section aria-label="Related findings">
            <h3 className="mb-2 text-[13px] font-medium text-muted-foreground">Raised because of this</h3>
            <ul className="space-y-1.5">{related.map((f) => <li key={f.id}><button type="button" onClick={() => w.openFinding(f.id)} className="flex w-full items-start gap-2 rounded-[6px] px-2 py-1.5 text-left hover:bg-surface-2"><span className="mt-0.5 shrink-0 rounded-[3px] bg-risk-soft px-1 font-mono text-[11px] text-risk">{f.ruleId}</span><span className="text-[13px] leading-[18px] text-muted-ink">{f.message}</span></button></li>)}</ul>
          </section>
        )}
      </div>
    </aside>
  );
}
