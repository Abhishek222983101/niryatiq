"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, Skeleton, StatusMark, Switch } from "@/components/kit";
import { docName, docOrder, factGroup, factLabel, factUnit, GROUPS, lineIndex, type FactGroupId } from "@/lib/ui/facts";
import { fmtFact, isCode, isNumeric } from "@/lib/ui/fact-format";
import { plural } from "@/lib/ui/format";
import { revealWithin } from "@/lib/ui/scroll";
import type { DocSummary, Matrix, MatrixCell, Verdict } from "@/lib/ui/types";
import { VERDICT_TEXT, VerdictGlyph, VerdictLegend, verdictTone } from "./Verdict";
import { useWorkspace } from "./useWorkspace";

const SHORT: Record<string, string> = { GSTINV: "GST", SUPINV: "SUP", EMAIL: "Email" };
const shortType = (t: string) => SHORT[t] ?? t;

type Col = { id: string; type: string; name: string; file: string; pending: boolean; failed: boolean; isNew: boolean };

/** The effective verdict once the truth has been accepted (D-F36): our own documents will be regenerated, third-party ones keep their value. */
function effective(c: MatrixCell): { v: Verdict; shown: unknown; struck?: unknown; caption?: string; sub?: string } {
  if (c.after?.reason === "regenerates") return { v: "match", shown: c.after.value, struck: c.value, caption: "after regeneration" };
  if (c.after?.reason === "source_differs") return { v: c.verdict, shown: c.value, struck: c.value, sub: `truth uses ${String(c.after.value)}` };
  return { v: c.verdict, shown: c.value };
}

const Cell = memo(function Cell({ k, col, c, ccy, r, ci, selected, changed, onOpen, newCol, delay }: { k: string; col: Col; c: MatrixCell | undefined; ccy?: string; r: number; ci: number; selected: boolean; changed: boolean; onOpen: () => void; newCol: boolean; delay: number }) {
  if (!c) return <td className="border-b border-l border-hairline px-1 py-1.5" data-r={r} data-c={ci}>{col.pending ? <span className="block px-2 text-muted-foreground/60" aria-label="Still reading">···</span> : <button type="button" data-testid={`cell-${k}-${col.type}`} data-verdict="unavailable" data-r={r} data-c={ci} aria-pressed={selected} onClick={onOpen} aria-label={`Not stated on ${col.name}: open the document`} className={cn("block min-h-11 w-full px-2 text-left text-muted-foreground/40 transition-colors hover:bg-surface-2 hover:text-muted-ink focus-visible:outline-2 focus-visible:outline-signal", selected && "bg-surface-2 outline-2 outline-signal")}>—</button>}</td>;
  const e = effective(c);
  const tone = verdictTone[e.v];
  const unavailable = c.verdict === "unavailable";
  const text = unavailable ? "" : fmtFact(k, e.shown, ccy) || c.raw;
  const struck = e.struck !== undefined ? fmtFact(k, e.struck, ccy) || c.raw : "";
  const unit = factUnit(k, ccy);
  const unitText = !unavailable && unit && !text.includes(unit) && isNumeric(k) && unit === "kg" ? ` ${unit}` : "";
  // the name starts with exactly what is printed in the cell (WCAG 2.5.3), then says where it is
  const label = [struck && e.struck !== e.shown ? struck : "", `${unavailable ? "Not stated" : text}${unitText}`, VERDICT_TEXT[e.v], e.caption ? `· ${e.caption}` : "", e.sub ?? ""].filter(Boolean).join(" ") + `. ${factLabel(k)} on ${col.name}. Open the source.`;
  return (
    <td className={cn("border-b border-l border-hairline p-0 align-top", tone.soft, changed && "changed-once")}>
      <button type="button" data-testid={`cell-${k}-${col.type}`} data-verdict={e.v} data-raw-verdict={c.verdict} data-r={r} data-c={ci} aria-label={label} aria-pressed={selected} onClick={onOpen}
        style={newCol ? { animationDelay: `${delay}ms` } : undefined}
        className={cn("group relative flex min-h-[52px] w-full flex-col items-start justify-center gap-0.5 px-2.5 py-1.5 text-left outline-offset-[-2px] transition-colors hover:bg-ink/[0.04] focus-visible:z-10", selected && "z-10 ring-2 ring-inset ring-signal", newCol && "pop-in")}>
        {struck && e.struck !== e.shown && <span className="tabular font-mono text-[10.5px] leading-3 text-muted-foreground line-through" data-testid={`cell-after-${k}-${col.type}`}>{struck}</span>}
        {struck && e.struck !== e.shown && " "}
        {struck && c.after?.reason === "source_differs" && <span className="sr-only" data-testid={`cell-after-${k}-${col.type}`}>source differs</span>}
        <span className={cn("block max-w-full truncate text-[13px] leading-[18px]", isCode(k) ? "font-mono text-[12.5px]" : isNumeric(k) ? "tabular" : "", unavailable && "text-muted-foreground", c.after?.reason === "source_differs" && "line-through decoration-muted-foreground/60")} title={c.raw && c.raw !== text ? `Printed as: ${c.raw}` : undefined}>
          {unavailable ? "Not stated" : text}{!unavailable && unit && !text.includes(unit) && isNumeric(k) && factUnit(k, ccy) === "kg" ? <>{" "}<span className="text-[11px] text-muted-foreground">{unit}</span></> : null}
        </span>
        {" "}
        <span className={cn("inline-flex items-center gap-1 text-[11px] leading-4", tone.text, changed && "stamp-in")}>
          <VerdictGlyph v={e.v} size={10} />{e.v === "match" && !e.caption ? <span className="sr-only">{VERDICT_TEXT[e.v]}</span> : VERDICT_TEXT[e.v]}
          {e.caption && " "}{e.caption && <span className="font-normal text-muted-foreground">· {e.caption}</span>}
        </span>
        {e.sub && <> {" "}<span className="text-[10.5px] leading-3 text-muted-foreground">{e.sub}</span></>}
      </button>
    </td>
  );
});

/** Facts × documents. A real table: row and column headers, one verdict per cell, every cell opens its source. Arrow keys move between cells. */
export function TruthMatrix() {
  const w = useWorkspace();
  const m = w.matrix.data;
  const [diffPref, setDiffPref] = useState<boolean | null>(null);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [collapsed, setCollapsed] = useState<Set<FactGroupId>>(new Set());
  const [known, setKnown] = useState<Set<string> | null>(null);
  const [snap, setSnap] = useState<{ m: Matrix | undefined; sigs: Record<string, string>; changed: Set<string> } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const cols: Col[] = useMemo(() => {
    const inMatrix = new Map((m?.documents ?? []).map((d) => [d.id, d]));
    const all: DocSummary[] = [...inMatrix.values(), ...(w.docs.data ?? []).filter((d) => !inMatrix.has(d.id) && d.docType !== "OTHER" && d.shipmentRef)];
    const counts: Record<string, number> = {};
    return all.sort((a, b) => docOrder(a.docType) - docOrder(b.docType) || a.createdAt.localeCompare(b.createdAt)).map((d) => {
      counts[d.docType] = (counts[d.docType] ?? 0) + 1;
      return { id: d.id, type: counts[d.docType] > 1 ? `${d.docType}-${counts[d.docType]}` : d.docType, name: docName(d.docType), file: d.fileName, pending: !inMatrix.has(d.id), failed: d.status === "failed", isNew: false };
    });
  }, [m?.documents, w.docs.data]);
  // columns added after the first paint animate in (the matrix fills column by column)
  // the columns present at the first paint do not animate; any that arrive later do (the matrix fills column by column)
  if (known === null && m) setKnown(new Set(cols.map((c) => c.id)));
  const colsWithNew = cols.map((c) => ({ ...c, isNew: known !== null && !known.has(c.id) }));

  const rawDiffers = (k: string) => Object.values(m?.cells[k] ?? {}).some((c) => c.verdict === "mismatch" || c.verdict === "close");
  const anyDiff = !!m && m.facts.some(rawDiffers);
  // auto: show everything while the documents are being read (so the columns visibly fill), then the problem rows. The person's own choice wins.
  const onlyDiff = diffPref ?? (!w.working && anyDiff);
  const rows = useMemo(() => {
    if (!m) return [];
    const list = m.facts.filter((k) => !onlyDiff || rawDiffers(k));
    const byGroup = new Map<FactGroupId, string[]>();
    for (const k of list) { const g = factGroup(k); byGroup.set(g, [...(byGroup.get(g) ?? []), k]); }
    const LINE_ORDER = ["style_no", "description", "hs_code", "qty", "uqc", "unit_price", "amount"];
    const lineSort = (a: string, b: string) => (lineIndex(a) ?? 0) - (lineIndex(b) ?? 0) || LINE_ORDER.indexOf(a.split(".")[1]) - LINE_ORDER.indexOf(b.split(".")[1]);
    return GROUPS.filter((g) => byGroup.has(g.id)).map((g) => ({ ...g, facts: g.id === "lines" ? [...byGroup.get(g.id)!].sort(lineSort) : byGroup.get(g.id)! }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, onlyDiff]);

  // which cells changed since the last read: they pulse once and nothing is re-sorted
  if (snap?.m !== m && m) {
    const sigs: Record<string, string> = {};
    const changed = new Set<string>();
    for (const k of m.facts) for (const [doc, c] of Object.entries(m.cells[k] ?? {})) {
      const key = `${k}|${doc}`;
      sigs[key] = `${c.verdict}|${c.after ? "a" : ""}|${JSON.stringify(c.after?.value ?? "")}`;
      if (snap && snap.sigs[key] !== undefined && snap.sigs[key] !== sigs[key]) changed.add(key);
    }
    setSnap({ m, sigs, changed });
  }
  const changedKeys = snap?.changed ?? new Set<string>();

  // keep the selected cell visible when the drawer covers the right side
  useEffect(() => {
    if (!w.evidence?.obs || !scroller.current) return;
    const el = scroller.current.querySelector<HTMLElement>(`[aria-pressed="true"]`);
    // sticky Fact + Truth columns are 320 px wide; the drawer covers the right 440 px on narrower screens
    const covered = window.innerWidth >= 1700 ? 0 : Math.min(440, window.innerWidth);
    if (el) revealWithin(scroller.current, el, { left: window.innerWidth < 640 ? 124 : 320, right: Math.max(0, covered - (window.innerWidth - scroller.current.getBoundingClientRect().right)) + 12, top: 44, bottom: 8 });
  }, [w.evidence?.obs]);

  if (w.matrix.error && !m) return <ErrorState what="the matrix" error={w.matrix.error} onRetry={() => void w.matrix.refresh()} />;
  if (!m) return <div className="space-y-2" data-testid="matrix-loading"><Skeleton className="h-10 w-full" /><Skeleton className="h-64 w-full" /></div>;
  if (!colsWithNew.length) return <EmptyState title="The matrix fills in as documents are read">Each document becomes a column; each fact a row.</EmptyState>;

  const ccy = (m.truth["totals.currency"]?.value as string | undefined) ?? "USD";
  // only the papers that say something in this view, unless the user picked papers: no sideways scrolling to find PO or PL
  const visibleKeys = rows.flatMap((g) => (collapsed.has(g.id) ? [] : g.facts));
  // the four papers the brief names, plus any paper that disagrees in this view
  const NAMED = new Set(["PO", "CI", "PL", "SI"]);
  const speaks = (c: Col) => c.pending || NAMED.has(shortType(c.type)) || visibleKeys.some((k) => { const cell = m.cells[k]?.[c.id]; if (!cell) return false; const v = effective(cell).v; return v === "mismatch" || v === "close"; });
  const cols2 = colsWithNew.filter((c) => (picked ? picked.has(c.id) : speaks(c)));
  const togglePick = (id: string) => setPicked((p) => { const base = new Set(p ?? cols2.map((c) => c.id)); if (base.has(id)) { if (base.size > 1) base.delete(id); } else base.add(id); return base; });
  const differ = m.facts.filter((k) => Object.values(m.cells[k] ?? {}).some((c) => { const v = effective(c).v; return v === "mismatch" || v === "close"; })).length;
  const open = (k: string, col: Col, c?: MatrixCell) => w.openEvidence(col.id, c?.observationId ?? null, k);
  const sel = w.evidence;

  const onKey = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (!t.dataset || t.dataset.r === undefined) return;
    const dr = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0, dc = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dr && !dc) return;
    e.preventDefault();
    let r = Number(t.dataset.r) + dr, c = Number(t.dataset.c) + dc;
    for (let guard = 0; guard < 80; guard++) {
      const next = scroller.current?.querySelector<HTMLElement>(`button[data-r="${r}"][data-c="${c}"]`);
      if (next) { next.focus(); return; }
      if (r < 0 || c < 0 || r > 200 || c > 40) return;
      r += dr; c += dc;
    }
  };

  let rowIndex = -1;
  return (
    <div data-testid="truth-matrix-wrap">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <VerdictLegend />
        <div className="flex items-center gap-4">
          <span className="text-[12.5px] text-muted-foreground" data-testid="matrix-summary">{plural(colsWithNew.length, "document")} · {plural(m.facts.length, "fact")} · <span className={differ ? "text-risk" : ""}>{differ} differ</span></span>
          <Switch checked={onlyDiff} onChange={setDiffPref} label="Only differences" testid="matrix-only-diff" />
        </div>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5" data-testid="matrix-docs" role="group" aria-label="Papers to compare">
        <span className="mr-1 text-[12.5px] text-muted-ink">Compare</span>
        {colsWithNew.map((c) => { const on = cols2.some((x) => x.id === c.id); return (
          <button key={c.id} type="button" data-doc={c.id} aria-pressed={on} onClick={() => togglePick(c.id)} title={`${c.name} · ${c.file}`}
            className={cn("h-8 rounded-full border px-3 font-mono text-[12px] transition-colors", on ? "border-ink bg-ink text-bg" : "border-hairline-strong bg-surface text-muted-ink hover:border-ink/50 hover:text-ink")}>{shortType(c.type)}</button>
        ); })}
        {picked && <button type="button" onClick={() => setPicked(null)} className="h-8 px-2 text-[12.5px] text-signal hover:underline">Auto</button>}
      </div>
      <div ref={scroller} onKeyDown={onKey} className="scroll-thin relative overflow-x-auto rounded-[10px] border border-hairline bg-surface sm:overflow-visible" data-testid="truth-matrix-scroll">
        <table data-testid="truth-matrix" className="w-max min-w-full border-separate border-spacing-0 text-left sm:w-full sm:table-fixed">
          <caption className="sr-only">Each fact of the shipment compared across every document. Each cell shows the printed value and a verdict.</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-30 sm:top-16 w-[112px] min-w-[112px] border-b border-hairline bg-surface-2 px-3 py-2 text-[12.5px] font-normal text-muted-foreground sm:w-[188px] sm:min-w-[188px]">Fact</th>
              <th scope="col" className="sticky top-0 z-20 sm:top-16 w-[112px] min-w-[112px] border-b border-l border-hairline bg-surface-2 px-3 py-2 text-[12.5px] font-normal text-muted-foreground sm:left-[188px] sm:z-30 sm:w-[132px] sm:min-w-[132px] sm:shadow-[1px_0_0_var(--hairline)]">Truth record</th>
              {cols2.map((c) => (
                <th key={c.id} scope="col" title={`${c.name} · ${c.file}`} className={cn("sticky top-0 z-20 sm:top-16 w-[124px] min-w-[124px] border-b border-l border-hairline bg-surface-2 px-2.5 py-1.5 text-left sm:w-auto sm:min-w-0", c.isNew && "pop-in")}>
                  <button type="button" onClick={() => w.openEvidence(c.id, null)} className="flex w-full flex-col items-start rounded-[3px] text-left hover:text-signal">
                    <span className="flex items-center gap-1.5 font-mono text-[12px] font-medium text-ink">{shortType(c.type)}{c.pending && !c.failed && <StatusMark state="working" size={11} />}{c.failed && <StatusMark state="failed" size={11} />}</span>
                    <span className="max-w-full truncate text-[11px] font-normal text-muted-foreground">{c.pending ? (c.failed ? "Couldn't read" : "Reading…") : c.file}</span>
                    <span className="sr-only">{c.name}: open the document</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <GroupRows key={g.id} g={g} collapsed={collapsed.has(g.id)} toggle={() => setCollapsed((s) => { const n = new Set(s); n.has(g.id) ? n.delete(g.id) : n.add(g.id); return n; })} ncols={cols2.length + 2}>
                {g.facts.map((k) => {
                  rowIndex++;
                  const t = m.truth[k];
                  const r = rowIndex;
                  const unit = factUnit(k, ccy);
                  return (
                    <tr key={k} data-testid={`row-${k}`}>
                      <th scope="row" className="sticky left-0 z-10 border-b border-hairline bg-surface px-3 py-2 text-left align-top text-[12.5px] font-normal leading-[18px] sm:text-[13px]" title={k}>{factLabel(k)}{unit && unit !== ccy && <span className="ml-1 text-[11px] text-muted-foreground">{unit}</span>}</th>
                      <td className="border-b border-l border-hairline bg-surface px-3 py-2 align-top sm:sticky sm:left-[188px] sm:z-10 sm:shadow-[1px_0_0_var(--hairline)]" data-testid={`truth-${k}`}>
                        <span className={cn("block truncate text-[13px] leading-[18px]", isCode(k) ? "font-mono text-[12.5px]" : isNumeric(k) ? "tabular" : "")}>{t ? fmtFact(k, t.value, ccy) : "—"}</span>
                        {t && <span className={cn("inline-flex items-center gap-1 text-[10.5px] leading-4", t.status === "verified" ? "text-v-match" : "text-muted-foreground")}>{t.status === "locked" ? <Lock className="size-2.5" aria-hidden /> : null}{t.status === "verified" ? "Verified" : t.status === "locked" ? "Locked" : "Proposed"}</span>}
                      </td>
                      {cols2.map((col, ci) => {
                        const cell = m.cells[k]?.[col.id];
                        const selected = !!sel && sel.doc === col.id && (cell?.observationId ? sel.obs === cell.observationId : sel.fact === k && !sel.obs);
                        return <Cell key={col.id} k={k} col={col} c={cell} ccy={ccy} r={r} ci={ci} selected={selected} changed={changedKeys.has(`${k}|${col.id}`)} onOpen={() => open(k, col, cell)} newCol={col.isNew} delay={Math.min(r * 18, 360)} />;
                      })}
                    </tr>
                  );
                })}
              </GroupRows>
            ))}
            {!rows.length && <tr><td colSpan={cols2.length + 2} className="px-4 py-10 text-center text-[14px] text-muted-ink">Everything matches. Nothing to show with this filter.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GroupRows({ g, collapsed, toggle, ncols, children }: { g: { id: string; label: string; facts: string[] }; collapsed: boolean; toggle: () => void; ncols: number; children: React.ReactNode }) {
  return (
    <>
      <tr data-testid={`group-${g.id}`}>
        <th colSpan={ncols} scope="colgroup" className="sticky left-0 z-10 border-b border-hairline bg-surface-2/70 p-0 text-left">
          <button type="button" onClick={toggle} aria-expanded={!collapsed} className="sticky left-0 flex h-9 items-center gap-2 px-3 text-[12.5px] font-medium text-muted-ink hover:text-ink">
            <ChevronDown className={cn("size-3.5 transition-transform", collapsed && "-rotate-90")} aria-hidden />{g.label}<span className="font-mono text-[11px] font-normal text-muted-foreground">{g.facts.length}</span>
          </button>
        </th>
      </tr>
      {!collapsed && children}
    </>
  );
}
