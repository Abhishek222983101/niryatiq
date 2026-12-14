"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { Chip, EmptyState, ErrorState, Kbd, Skeleton } from "@/components/kit";
import { nq, errorCopy } from "@/lib/ui/api";
import { invalidate } from "@/lib/ui/live";
import { fmtFact } from "@/lib/ui/fact-format";
import { OWN_DOCS, factLabel } from "@/lib/ui/facts";
import { plural } from "@/lib/ui/format";
import type { DecisionBody, Finding, Matrix } from "@/lib/ui/types";
import { DecidedRow, FindingCard } from "./FindingCard";
import { useWorkspace } from "./useWorkspace";
import { TOUR_EVENT } from "@/components/guide/tour";

const KEYS = ["ship", "matrix", "findings", "docs", "actions", "facthist", "deadlines"];

/** What the matrix will show once a value is accepted: our own documents regenerate, third-party ones keep their value (D-F36). */
function withAfter(m: Matrix, f: Finding, value: unknown): Matrix {
  const cells = structuredClone(m.cells);
  const truth = { ...m.truth };
  for (const k of f.factKeys) {
    truth[k] = { value, status: "verified" };
    for (const d of m.documents) {
      const c = cells[k]?.[d.id];
      if (c && c.verdict !== "match" && c.verdict !== "unavailable") c.after = { value, verdict: "match", reason: OWN_DOCS.includes(d.docType) ? "regenerates" : "source_differs" };
    }
  }
  return { ...m, cells, truth };
}

export function FindingsTab() {
  const w = useWorkspace();
  const all = w.findings.data;
  const [showAll, setShowAll] = useState(false);
  const open = useMemo(() => (all ?? []).filter((f) => f.status === "open").sort((a, b) => ({ blocker: 0, warning: 1, info: 2 }[a.severity] - { blocker: 0, warning: 1, info: 2 }[b.severity])), [all]);
  const decided = (all ?? []).filter((f) => f.status !== "open");
  const expanded = w.focus && open.some((f) => f.id === w.focus) ? w.focus : open[0]?.id ?? null;

  // decisions still waiting on the server: only the last answer is applied, so a slow earlier answer cannot bring a blocker back
  const inflight = useRef(0);
  const settle = useCallback((readiness: unknown) => {
    if (--inflight.current > 0) return;
    if (readiness) w.detail.mutate((cur) => cur && { ...cur, readiness: readiness as typeof cur.readiness });
    for (const k of KEYS) invalidate(`${k}-${w.ref}`);
    invalidate("ships");
  }, [w]);

  const decide = useCallback(async (f: Finding, body: DecisionBody): Promise<boolean> => {
    const prevF = w.findings.data, prevD = w.detail.data, prevM = w.matrix.data;
    const value = body.decision === "accept" ? f.suggestion?.proposed : body.value;
    const idx = open.findIndex((x) => x.id === f.id);
    // optimistic: the card settles, the blocker count drops, the cell turns green. Revert on failure.
    w.findings.mutate((cur) => cur?.map((x) => (x.id === f.id ? { ...x, status: body.decision === "accept" ? "accepted" : body.decision === "override" ? "overridden" : "dismissed" } : x)));
    w.detail.mutate((cur) => cur && { ...cur, readiness: { ...cur.readiness, blockers: cur.readiness.blockers.filter((b) => b.findingId !== f.id), inrAtRisk: Math.max(0, cur.readiness.inrAtRisk - (f.impact.inr ?? 0)), verdict: cur.readiness.blockers.filter((b) => b.findingId !== f.id).length === 0 ? "go" : cur.readiness.verdict } });
    if (body.decision !== "dismiss" && !f.suggestion?.effect.notifies.length) w.matrix.mutate((cur) => cur && withAfter(cur, f, value));
    const next = open.filter((x) => x.id !== f.id)[Math.min(idx, open.length - 2)];
    w.setFocus(next?.id ?? null);
    inflight.current++;
    try {
      const res = await nq.findings.decide(f.id, body);
      settle(res.readiness);
      const label = f.suggestion ? factLabel(f.suggestion.factKey).toLowerCase() : f.ruleId;
      toast.success(body.decision === "accept" ? `Accepted: ${label} is ${fmtFact(f.suggestion!.factKey, f.suggestion!.proposed)}` : body.decision === "override" ? `Using your value for ${label}` : `Dismissed ${f.ruleId}`);
      return true;
    } catch (e) {
      settle(null);
      w.findings.mutate(prevF as Finding[]); w.detail.mutate(prevD!); w.matrix.mutate(prevM!); w.setFocus(f.id);
      toast.error(`Couldn't save, try again. ${errorCopy(e)}`);
      return false;
    }
  }, [w, open]);

  // undo = reopen the decision on the server: every fact it wrote goes back to its previous version, the finding opens again (W1.4)
  const undo = useCallback(async (f: Finding) => {
    const prevF = w.findings.data, prevD = w.detail.data;
    // optimistic, like accept: the finding opens and its blocker is back at once; the server's re-check (a few seconds) then confirms
    w.findings.mutate((cur) => cur?.map((x) => (x.id === f.id ? { ...x, status: "open" } : x)));
    if (f.severity === "blocker") w.detail.mutate((cur) => cur && (cur.readiness.blockers.some((b) => b.findingId === f.id) ? cur : { ...cur, readiness: { ...cur.readiness, verdict: "no_go", inrAtRisk: cur.readiness.inrAtRisk + (f.impact.inr ?? 0), blockers: [...cur.readiness.blockers, { findingId: f.id, ruleId: f.ruleId, message: f.message }] } }));
    toast.success(`Undone: ${f.ruleId} is open again`);
    inflight.current++;
    try {
      const res = await nq.findings.decide(f.id, { decision: "reopen" });
      settle(res.readiness);
    } catch (e) { settle(null); w.findings.mutate(prevF as Finding[]); if (prevD) w.detail.mutate(prevD); toast.error(errorCopy(e)); }
  }, [w]);

  const evidence = useCallback((f: Finding) => {
    const m = w.matrix.data; if (!m) return;
    const obs = f.observationIds[0];
    for (const k of f.factKeys) for (const d of m.documents) if (m.cells[k]?.[d.id]?.observationId === obs) { w.openEvidence(d.id, obs, k); return; }
    for (const k of f.factKeys) for (const d of m.documents) { const c = m.cells[k]?.[d.id]; if (c && (c.verdict === "mismatch" || c.verdict === "close")) { w.openEvidence(d.id, c.observationId, k); return; } }
  }, [w]);

  // j / k move between open findings, a accepts, e shows the source. Not while typing.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      const i = open.findIndex((f) => f.id === expanded);
      if (e.key === "j" && open[i + 1]) { w.setFocus(open[i + 1].id); }
      else if (e.key === "k" && open[i - 1]) { w.setFocus(open[i - 1].id); }
      else if (e.key === "e" && open[i]) { evidence(open[i]); }
      else if (e.key === "a" && open[i]?.suggestion && !open[i].suggestion!.effect.notifies.length) { void decide(open[i], { decision: "accept" }); }
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [open, expanded, w, decide, evidence]);

  // tour: "Go to the first blocker"
  useEffect(() => {
    const h = (e: Event) => { if ((e as CustomEvent).detail?.kind === "finding" && open[0]) w.setFocus(open[0].id); };
    window.addEventListener(TOUR_EVENT, h);
    return () => window.removeEventListener(TOUR_EVENT, h);
  }, [open, w]);
  // bring the expanded card into view inside the page
  useEffect(() => { if (w.focus) document.getElementById(`finding-${w.focus}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [w.focus]);

  const approvalLink = () => document.querySelector("[data-testid^='action-card-']")?.scrollIntoView({ block: "center", behavior: "smooth" });

  if (w.findings.error && !all) return <ErrorState what="the findings" error={w.findings.error} onRetry={() => void w.findings.refresh()} />;
  if (!all) return <div className="space-y-2" data-testid="findings-loading"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>;

  const groups = (["blocker", "warning", "info"] as const).map((sev) => ({ sev, items: open.filter((f) => f.severity === sev) })).filter((g) => g.items.length);
  const LABEL = { blocker: "Blockers", warning: "Warnings", info: "For your information" };

  return (
    <div className="space-y-6" data-testid="findings">
      {!open.length ? (
        <EmptyState title={all.length ? "Everything matches. Ready to generate." : "No findings yet"} action={undefined}>
          {all.length ? "Every problem is accepted, replaced or dismissed. Generate the pack from the readiness card." : "Add documents and the examiner lists what it finds here."}
        </EmptyState>
      ) : (
        <>
          <p className="hidden items-center gap-2 text-[12.5px] text-muted-foreground md:flex" aria-hidden><Kbd>j</Kbd><Kbd>k</Kbd> next and previous · <Kbd>a</Kbd> accept · <Kbd>e</Kbd> show the source</p>
          {groups.map((g) => {
            const list = g.items.length > 7 && !showAll && g.sev !== "blocker" ? g.items.slice(0, 7) : g.items;
            return (
              <section key={g.sev} aria-label={LABEL[g.sev]} className="space-y-2.5">
                <h3 className="flex items-center gap-2 text-[14px] font-medium">{LABEL[g.sev]} <Chip tone={g.sev === "blocker" ? "risk" : g.sev === "warning" ? "warn" : "neutral"} className="h-5 text-[11px]">{g.items.length}</Chip></h3>
                {list.map((f) => <FindingCard key={f.id} f={f} open={f.id === expanded} onToggle={() => w.setFocus(f.id === expanded ? null : f.id)} onDecide={decide} onEvidence={evidence} onApprovalLink={approvalLink} />)}
                {g.items.length > list.length && <button type="button" onClick={() => setShowAll(true)} className="text-[13px] text-signal hover:underline">Show {g.items.length - list.length} more</button>}
              </section>
            );
          })}
        </>
      )}
      {decided.length > 0 && (
        <section aria-label="Decided" className="space-y-2">
          <h3 className="flex items-center gap-2 text-[14px] font-medium text-muted-ink"><CheckCircle2 className="size-4 text-v-match" aria-hidden />Decided <span className="font-mono text-[12px] font-normal text-muted-foreground">{plural(decided.length, "finding")}</span></h3>
          <ul className="space-y-1.5" data-testid="decided-list">{decided.map((f) => <DecidedRow key={f.id} f={f} onUndo={undo} />)}</ul>
        </section>
      )}
    </div>
  );
}
