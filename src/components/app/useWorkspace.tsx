"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { nq } from "@/lib/ui/api";
import { invalidate, useLive, type Live } from "@/lib/ui/live";
import { NqError } from "@/lib/ui/nq";
import type { Action, AuditEvent, Deadline, DocSummary, Finding, Matrix, ShipmentDetail } from "@/lib/ui/types";

export type Tab = "matrix" | "findings" | "documents" | "timeline";
export const TABS: Tab[] = ["matrix", "findings", "documents", "timeline"];

/** The events feed: poll `?after=seq` every 1.5 s with ETag, keep them all, and refresh whatever the new events touch (D-F07). */
function useEvents(ref: string) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState<NqError>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stopped = false; let seq = 0; let first = true; let t: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stopped) return;
      let wait = 1500;
      if (!document.hidden) {
        try {
          const r = await nq.shipments.events(ref, seq);
          if (stopped) return;
          setError(undefined);
          if (r) {
            const fresh = r.events.filter((e) => e.seq > seq);
            if (fresh.length) {
              seq = Math.max(seq, ...fresh.map((e) => e.seq));
              setEvents((cur) => [...cur, ...fresh]);
              if (!first) for (const k of ["ship", "matrix", "findings", "docs", "actions", "pack", "deadlines", "exchange", "facthist"]) invalidate(`${k}-${ref}`);
            }
          }
          first = false; setReady(true);
        } catch (e) {
          if (stopped) return;
          const err = e instanceof NqError ? e : new NqError("E_UNKNOWN", String(e));
          setError(err); setReady(true); wait = err.notBuilt ? 15000 : 4000;
        }
      }
      t = setTimeout(tick, wait);
    };
    void tick();
    const vis = () => { if (!document.hidden) { clearTimeout(t); void tick(); } };
    document.addEventListener("visibilitychange", vis);
    return () => { stopped = true; clearTimeout(t); document.removeEventListener("visibilitychange", vis); };
  }, [ref]);
  return { events, error, ready };
}

type Ctx = {
  ref: string;
  detail: Live<ShipmentDetail>; matrix: Live<Matrix>; findings: Live<Finding[]>; docs: Live<DocSummary[]>; deadlines: Live<Deadline[]>; actions: Live<Action[]>;
  events: AuditEvent[]; eventsError: NqError | undefined; eventsReady: boolean;
  tab: Tab; setTab: (t: Tab) => void;
  focus: string | null; setFocus: (id: string | null) => void;
  /** switch to the Findings tab and open one finding, in a single URL update */
  openFinding: (id: string | null) => void;
  evidence: { doc: string; obs: string | null; fact: string | null } | null; openEvidence: (doc: string, obs?: string | null, fact?: string | null) => void; closeEvidence: () => void;
  /** most blockers seen this session: the goal-gradient denominator */
  maxBlockers: number;
  working: boolean;
};
const C = createContext<Ctx | null>(null);
export const useWorkspace = () => { const c = useContext(C); if (!c) throw new Error("useWorkspace outside WorkspaceProvider"); return c; };

export function WorkspaceProvider({ shipmentRef: ref, children }: { shipmentRef: string; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const tab = (TABS.includes(sp.get("tab") as Tab) ? sp.get("tab") : "matrix") as Tab;
  const focus = sp.get("focus");
  const evDoc = sp.get("doc");
  const evObs = sp.get("obs");
  const evFact = sp.get("fact");

  const detail = useLive(`ship-${ref}`, () => nq.shipments.get(ref), 8000);
  const matrix = useLive(`matrix-${ref}`, () => nq.shipments.matrix(ref), 12000);
  const findings = useLive(`findings-${ref}`, () => nq.shipments.findings(ref), 12000);
  const docs = useLive(`docs-${ref}`, () => nq.documents.list({ shipment: ref }), 8000);
  const deadlines = useLive(`deadlines-${ref}`, () => nq.shipments.deadlines(ref), 30000);
  const actions = useLive(`actions-${ref}`, () => nq.actions.list({ shipment: ref }), 8000);
  const { events, error: eventsError, ready: eventsReady } = useEvents(ref);

  const verdict = detail.data?.readiness.verdict;
  const working = verdict === "checking" || (docs.data ?? []).some((d) => d.status === "received" || d.status === "classified");
  // D-F37: kick the job runner from the open workspace while work is pending. The browser never holds a secret.
  useEffect(() => {
    if (!working) return;
    void nq.jobs.run().catch(() => {});
    const i = setInterval(() => void nq.jobs.run().catch(() => {}), 5000);
    return () => clearInterval(i);
  }, [working]);
  // presence heartbeat: an open workspace stops the escalation ladder (SPEC §9.2)
  useEffect(() => {
    void nq.shipments.presence(ref).catch(() => {});
    const i = setInterval(() => { if (!document.hidden) void nq.shipments.presence(ref).catch(() => {}); }, 30000);
    return () => clearInterval(i);
  }, [ref]);

  // goal-gradient denominator: the most blockers seen in this session (adjusting state while rendering is the sanctioned pattern)
  const [maxB, setMaxB] = useState(0);
  const nowB = detail.data?.readiness.blockers.length ?? 0;
  if (nowB > maxB) setMaxB(nowB);

  const set = useCallback((patch: Record<string, string | null>) => {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === "") p.delete(k); else p.set(k, v); }
    const q = p.toString();
    router.replace(q ? `${path}?${q}` : path, { scroll: false });
  }, [router, path]);

  const value = useMemo<Ctx>(() => ({
    ref, detail, matrix, findings, docs, deadlines, actions, events, eventsError, eventsReady,
    tab, setTab: (t) => set({ tab: t === "matrix" ? null : t, focus: null }),
    focus, setFocus: (id) => set({ focus: id }),
    openFinding: (id) => set({ tab: "findings", focus: id }),
    evidence: evDoc ? { doc: evDoc, obs: evObs, fact: evFact } : null,
    openEvidence: (doc, obs, fact) => set({ doc, obs: obs ?? null, fact: fact ?? null }),
    closeEvidence: () => set({ doc: null, obs: null, fact: null }),
    maxBlockers: maxB, working,
  }), [ref, detail, matrix, findings, docs, deadlines, actions, events, eventsError, eventsReady, tab, focus, evDoc, evObs, evFact, working, maxB, set]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
