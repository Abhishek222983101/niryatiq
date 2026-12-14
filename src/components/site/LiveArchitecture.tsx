"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowUpRight, Pause, Play, Radio, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The system as a container yard, live. Every module is a container on the quay; roads carry the work between them.
 * A container wakes when the real job queue or audit trail says that module ran (GET /api/v1/system/pulse, every 1.5 s).
 * Nothing here is scripted: when nothing is running it replays the last real run, and says so.
 */

type Mod = "inbox" | "mailroom" | "reader" | "llm" | "truth" | "examiner" | "you" | "archivist" | "customs" | "hs" | "clerk" | "dispatcher" | "channels" | "platform" | "xportpro";
type Flow = "documents" | "people" | "ml" | "outputs";
type Block = { id: Mod; name: string; tag?: string; role: string; at: [number, number]; size: [number, number, number]; kind?: "agent" | "core" | "ml" | "human" | "edge"; code?: string; proof?: { href: string; label: string }; tests?: string[]; does: string };

const BLOCKS: Block[] = [
  { id: "inbox", name: "Inbox", role: "email · upload · WhatsApp", at: [0, 0], size: [1.7, 1.7, 0.55], kind: "edge", does: "Where papers arrive: a forwarded email, a drag and drop, or a photo on WhatsApp.", code: "src/app/api/v1/documents" },
  { id: "mailroom", name: "Mailroom", role: "types and files", at: [3, 0], size: [2, 1.7, 1.15], kind: "agent", code: "src/lib/agents/mailroom", tests: ["mailroom"], does: "Splits emails into documents, decides what each paper is, and files it to the right shipment by its references.", proof: { href: "/app/inbox", label: "Inbox" } },
  { id: "reader", name: "Reader", role: "reads every value", at: [6.2, 0], size: [2, 1.7, 1.15], kind: "agent", code: "src/lib/agents/reader", tests: ["reader", "canon"], does: "Reads PDFs, spreadsheets, photos and emails. A value is kept only if it is printed where the model says it is.", proof: { href: "/proof#extraction", label: "Extraction report" } },
  { id: "llm", name: "OCR + model", tag: "OCR+LLM", role: "Groq · tesseract", at: [6.4, -3.6], size: [1.5, 1.4, 0.75], kind: "ml", code: "src/lib/llm", tests: ["llm"], does: "Word boxes from OCR, values from a language model. Live calls are capped; tests replay recorded answers." },
  { id: "truth", name: "Truth record", tag: "RECORD", role: "one versioned record", at: [9.6, -0.35], size: [2.4, 2.4, 2.1], kind: "core", code: "src/lib/core", tests: ["core", "db"], does: "One record per shipment. Every fact keeps its versions; the audit log is append-only; jobs run from a Postgres queue.", proof: { href: "/proof#latency", label: "Re-check speed" } },
  { id: "examiner", name: "Examiner", role: "22 rules, every paper", at: [9.8, -3.9], size: [2, 1.7, 1.15], kind: "agent", code: "src/lib/agents/examiner", tests: ["examiner"], does: "Compares every fact on every paper with the record, line by line. Rules decide, not a model.", proof: { href: "/proof#findings", label: "Findings report" } },
  { id: "you", name: "You", role: "approve or override", at: [9.9, 3.4], size: [1.6, 1.6, 0.8], kind: "human", does: "Nothing verified changes without a person. Each decision is versioned and can be undone.", proof: { href: "/app/s/SHP-118?tab=findings", label: "Findings" } },
  { id: "archivist", name: "Archivist", role: "search · Ask · history", at: [6.3, 3.4], size: [2, 1.6, 1], kind: "agent", code: "src/lib/agents/archivist", tests: ["archivist"], does: "Indexes every shipment. Plain questions become a checked query; past shipments pre-fill the next one.", proof: { href: "/app/ask", label: "Ask" } },
  { id: "customs", name: "Customs desk", tag: "CUSTOMS", role: "HS · schemes · price", at: [13.6, -3.9], size: [2, 1.7, 1.15], kind: "agent", code: "src/lib/agents/customs", tests: ["customs"], does: "Suggests HS codes, checks RoDTEP, drawback and LUT, and flags prices outside the market band." },
  { id: "hs", name: "niryat-hs-v1", tag: "HS MODEL", role: "our fine-tuned model", at: [16.8, -3.8], size: [1.5, 1.4, 0.75], kind: "ml", code: "ml/", does: "Trained on public customs rulings, tested on rulings dated after training. Says “not sure” below a threshold.", proof: { href: "/proof#model", label: "Model report" } },
  { id: "clerk", name: "Clerk", role: "writes the pack", at: [13.6, -0.1], size: [2, 1.7, 1.15], kind: "agent", code: "src/lib/agents/clerk", tests: ["clerk"], does: "Locked until blockers clear. Writes 10 documents from the record and reads them back: 0 differences.", proof: { href: "/app/s/SHP-118/pack", label: "The pack" } },
  { id: "dispatcher", name: "Dispatcher", role: "deadlines · reminders", at: [13.6, 3.4], size: [2, 1.6, 1.05], kind: "agent", code: "src/lib/agents/dispatcher", tests: ["dispatcher"], does: "Watches every cut-off and legal date. Escalates app → email → a call that can approve one action.", proof: { href: "/app/radar", label: "Deadline radar" } },
  { id: "channels", name: "Email · call", tag: "CHANNELS", role: "allow-listed", at: [17, 3.5], size: [1.5, 1.4, 0.6], kind: "edge", code: "src/lib/channels", does: "Email only to the allow-list; calls only to the owner's number, capped per day." },
  { id: "platform", name: "API v1", role: "REST · webhooks · MCP", at: [17.2, -0.1], size: [1.9, 1.7, 1.15], kind: "agent", code: "src/lib/platform", tests: ["platform"], does: "The same API this app uses: OpenAPI 3.1, signed webhooks, an embeddable panel and an MCP server.", proof: { href: "/docs", label: "API docs" } },
  { id: "xportpro", name: "XportPRO", role: "the host ERP · CHA", at: [20.6, -0.3], size: [2.3, 2.1, 0.9], kind: "edge", does: "Where NiryatIQ lives: XportPRO calls the API; the customs broker gets one signed package." },
];
const BY = Object.fromEntries(BLOCKS.map((b) => [b.id, b])) as Record<Mod, Block>;

type Lane = { id: string; from: Mod; to: Mod; flows: Flow[] };
const LANES: Lane[] = [
  { id: "in", from: "inbox", to: "mailroom", flows: ["documents"] },
  { id: "file", from: "mailroom", to: "reader", flows: ["documents"] },
  { id: "ocr", from: "reader", to: "llm", flows: ["ml", "documents"] },
  { id: "read", from: "reader", to: "truth", flows: ["documents"] },
  { id: "check", from: "truth", to: "examiner", flows: ["documents"] },
  { id: "decide", from: "you", to: "truth", flows: ["people"] },
  { id: "index", from: "truth", to: "archivist", flows: ["people"] },
  { id: "assess", from: "truth", to: "customs", flows: ["ml"] },
  { id: "hs", from: "customs", to: "hs", flows: ["ml"] },
  { id: "pack", from: "truth", to: "clerk", flows: ["outputs"] },
  { id: "watch", from: "truth", to: "dispatcher", flows: ["people", "outputs"] },
  { id: "notify", from: "dispatcher", to: "channels", flows: ["people", "outputs"] },
  { id: "api", from: "clerk", to: "platform", flows: ["outputs"] },
  { id: "host", from: "platform", to: "xportpro", flows: ["outputs"] },
];
const FLOWS: { id: Flow; label: string; line: string }[] = [
  { id: "documents", label: "Documents", line: "Paper in → typed → read with its source → one record → checked" },
  { id: "people", label: "People", line: "A person decides every fix; deadlines reach them by app, email, then a call" },
  { id: "ml", label: "ML", line: "OCR + a language model read; our own HS model classifies; rules, not models, decide" },
  { id: "outputs", label: "Outputs", line: "The pack is written from the record, then handed to XportPRO and the CHA" },
];

/** What a real job or event means here: which container wakes, which road carries it, and one line for the log. */
const JOB: Record<string, { mod: Mod; lane?: string; text: string }> = {
  "mailroom.ingest_message": { mod: "mailroom", lane: "in", text: "split an email into documents" },
  "mailroom.classify": { mod: "mailroom", text: "typed a document" },
  "reader.parse": { mod: "reader", lane: "file", text: "parsed a document" },
  "reader.extract": { mod: "reader", lane: "ocr", text: "extracted values with their sources" },
  "examiner.check": { mod: "examiner", lane: "check", text: "checked every fact against every paper" },
  "customs.assess": { mod: "customs", lane: "assess", text: "assessed HS, schemes and prices" },
  "dispatcher.evaluate": { mod: "dispatcher", lane: "watch", text: "re-computed deadlines" },
  "dispatcher.notify": { mod: "dispatcher", lane: "notify", text: "sent a reminder" },
  "clerk.generate": { mod: "clerk", lane: "pack", text: "generated the pack" },
  "clerk.exchange": { mod: "clerk", lane: "api", text: "built the Exchange package" },
  "archivist.index": { mod: "archivist", lane: "index", text: "indexed the shipment for search" },
  "webhook.deliver": { mod: "platform", lane: "host", text: "delivered a signed webhook" },
};
const EVENT: Record<string, { mod: Mod; lane?: string; text: string }> = {
  "document.received": { mod: "mailroom", lane: "in", text: "received a document" },
  "document.classified": { mod: "mailroom", text: "typed a document" },
  "document.filed": { mod: "mailroom", lane: "file", text: "filed it to the shipment" },
  "document.read": { mod: "reader", lane: "read", text: "read a document into the record" },
  "document.failed": { mod: "reader", text: "could not read a document" },
  "check.completed": { mod: "examiner", lane: "check", text: "finished a full check" },
  "finding.created": { mod: "examiner", text: "raised a problem" },
  "finding.resolved": { mod: "examiner", text: "cleared a problem on re-check" },
  "shipment.no_go": { mod: "examiner", text: "set the verdict to No-Go" },
  "finding.decided": { mod: "you", lane: "decide", text: "decided a fix" },
  "fact.verified": { mod: "you", lane: "decide", text: "verified a fact" },
  "fact.restored": { mod: "you", lane: "decide", text: "restored a fact version" },
  "pack.generated": { mod: "clerk", lane: "pack", text: "wrote the pack" },
  "pack.blocked": { mod: "clerk", text: "refused: blockers are open" },
  "exchange.built": { mod: "clerk", lane: "api", text: "built the Exchange package" },
  "handoff.ready": { mod: "platform", lane: "host", text: "offered the hand-off" },
  "action.created": { mod: "dispatcher", text: "prepared an action for approval" },
  "action.approved": { mod: "you", text: "approved an action" },
  "action.executed": { mod: "dispatcher", lane: "notify", text: "carried out an approved action" },
  "action.escalated": { mod: "dispatcher", lane: "notify", text: "escalated a reminder" },
  "call.started": { mod: "channels", lane: "notify", text: "started a call" },
  "call.answered": { mod: "channels", text: "call answered" },
  "message.sent": { mod: "channels", lane: "notify", text: "sent a message" },
  "message.received": { mod: "inbox", lane: "in", text: "a message arrived" },
  "shipment.status": { mod: "truth", text: "moved the shipment to its next stage" },
  "webhook.test": { mod: "platform", lane: "host", text: "sent a test webhook" },
};

/* isometric projection: x runs down-right, y down-left, z up */
const S = 46, C = 0.866;
const P = (x: number, y: number, z = 0): [number, number] => [(x - y) * C * S, (x + y) * 0.5 * S - z * S];
const pts = (a: [number, number][]) => a.map((p) => p.join(",")).join(" ");
const centre = (b: Block): [number, number] => [b.at[0] + b.size[0] / 2, b.at[1] + b.size[1] / 2];
/** a road between two containers: along x first, then y, on the ground */
function road(l: Lane): [number, number][] {
  const [ax, ay] = centre(BY[l.from]), [bx, by] = centre(BY[l.to]);
  return [P(ax, ay), P(bx, ay), P(bx, by)];
}

type Pulse = { pos: number; jobs: { id: string; kind: string; status: string; at: string; startedAt: string | null; shipmentRef: string | null }[]; events: { seq: number; type: string; actor: { kind: string; id: string }; shipmentRef: string | null; at: string }[]; lastSeq: number; now: string };
type Log = { key: string; at: string; mod: Mod; text: string; ref: string | null; replay?: boolean; failed?: boolean };
type Packet = { key: string; lane: string; born: number };

export function LiveArchitecture({ tests }: { tests: Record<string, { passed: number; failed: number }> | null }) {
  const [lit, setLit] = useState<Partial<Record<Mod, number>>>({});
  const [failed, setFailed] = useState<Partial<Record<Mod, number>>>({});
  const [runs, setRuns] = useState<Partial<Record<Mod, number>>>({});
  const [log, setLog] = useState<Log[]>([]);
  const [packets, setPackets] = useState<Packet[]>([]);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [pick, setPick] = useState<Mod>("truth");
  const [hover, setHover] = useState<Mod | null>(null);
  const [mode, setMode] = useState<"connecting" | "live" | "replay" | "offline">("connecting");
  const [paused, setPaused] = useState(false);
  const [lastLive, setLastLive] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const seq = useRef(0);
  const jobState = useRef(new Map<string, string>());
  const history = useRef<Pulse["events"]>([]);
  const replayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveAt = useRef(0);

  const fire = useCallback((mod: Mod, lane: string | undefined, entry: Omit<Log, "mod">) => {
    const now = Date.now();
    setLit((m) => ({ ...m, [mod]: now }));
    if (entry.failed) setFailed((m) => ({ ...m, [mod]: now }));
    if (!entry.replay) setRuns((m) => ({ ...m, [mod]: (m[mod] ?? 0) + 1 }));
    if (lane) setPackets((p) => [...p.filter((x) => now - x.born < 1600).slice(-24), { key: `${entry.key}-${now}`, lane, born: now }]);
    setLog((l) => (l.some((x) => x.key === entry.key) ? l : [{ ...entry, at: entry.replay ? entry.at : new Date(now).toISOString(), mod }, ...l].slice(0, 80)));
  }, []);

  /* replay the last real run when nothing is happening (labelled as a replay; any live event stops it) */
  const stopReplay = useCallback(() => { if (replayTimer.current) clearTimeout(replayTimer.current); replayTimer.current = null; }, []);
  const startReplay = useCallback(() => {
    stopReplay();
    // the last real run, de-duplicated (one line per event), oldest first
    const seen = new Set<number>();
    const evs = history.current.filter((e) => EVENT[e.type] && !seen.has(e.seq) && (seen.add(e.seq), true)).sort((a, b) => a.seq - b.seq).slice(-40);
    setLog((l) => l.filter((x) => !x.replay));
    if (!evs.length) return;
    setMode("replay");
    let i = 0;
    const step = () => {
      if (i >= evs.length) { replayTimer.current = setTimeout(() => { i = 0; setLog((l) => l.filter((x) => !x.replay)); step(); }, 3200); return; }
      const e = evs[i++]; const m = EVENT[e.type];
      fire(m.mod, m.lane, { key: `r${e.seq}`, at: e.at, text: m.text, ref: e.shipmentRef, replay: true });
      replayTimer.current = setTimeout(step, 520);
    };
    step();
  }, [fire, stopReplay]);

  useEffect(() => {
    if (paused) { stopReplay(); return; }
    let stop = false, first = true;
    const poll = async () => {
      try {
        const r = await fetch(`/api/v1/system/pulse?after=${seq.current}`, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const p = (await r.json()).data as Pulse;
        if (stop) return;
        if (first) {
          history.current = p.events;
          for (const j of p.jobs) jobState.current.set(j.id, j.status);
          seq.current = p.lastSeq; first = false;
          if (mode === "connecting") setMode("live");
        } else {
          let any = false;
          for (const e of p.events) {
            const m = EVENT[e.type]; if (!history.current.some((h) => h.seq === e.seq)) history.current = [...history.current, e].slice(-120);
            if (!m) continue;
            any = true; fire(m.mod, m.lane, { key: `e${e.seq}`, at: e.at, text: m.text, ref: e.shipmentRef, failed: e.type.endsWith("failed") });
          }
          for (const j of p.jobs) {
            const was = jobState.current.get(j.id); if (was === j.status) continue;
            jobState.current.set(j.id, j.status);
            const m = JOB[j.kind]; if (!m || j.status === "queued") continue;
            any = true; fire(m.mod, m.lane, { key: `j${j.id}${j.status}`, at: j.startedAt ?? j.at, text: j.status === "running" ? `${m.text}…` : j.status === "done" ? m.text : `${m.text}: ${j.status}`, ref: j.shipmentRef, failed: j.status === "failed" || j.status === "dead" });
          }
          seq.current = p.lastSeq;
          if (any) { stopReplay(); liveAt.current = Date.now(); setLastLive(Date.now()); setMode("live"); }
        }
        if (Date.now() - liveAt.current > 12_000 && !replayTimer.current && history.current.length) startReplay();
      } catch { if (!stop) setMode("offline"); }
    };
    void poll();
    const t = setInterval(poll, 1500);
    return () => { stop = true; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one poller for the page; mode only seeds the first label
  }, [paused, fire, startReplay, stopReplay]);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => { clearInterval(t); stopReplay(); }; }, [stopReplay]);

  const isLit = (m: Mod) => (lit[m] ?? 0) > now - 2200;
  const isBad = (m: Mod) => (failed[m] ?? 0) > now - 6000;
  const inFlow = (l: Lane) => !flow || l.flows.includes(flow);
  const modsInFlow = useMemo(() => new Set(flow ? LANES.filter((l) => l.flows.includes(flow)).flatMap((l) => [l.from, l.to]) : BLOCKS.map((b) => b.id)), [flow]);

  // frame the yard
  const box = useMemo(() => {
    const xs: number[] = [], ys: number[] = [];
    const [x0, y0, x1, y1] = BASE;
    for (const [x, y, z] of [[x0, y0, 0], [x1, y0, 0], [x1, y1 + WATER, -BASE_H], [x0, y1 + WATER, -BASE_H], [x1, y1 + WATER, 0]]) { const q = P(x, y, z); xs.push(q[0]); ys.push(q[1]); }
    for (const b of BLOCKS) { const q = P(b.at[0] + b.size[0] / 2, b.at[1] + b.size[1] / 2, b.size[2]); ys.push(q[1] - 58); }
    return { x: Math.min(...xs) - 16, y: Math.min(...ys) - 8, w: Math.max(...xs) - Math.min(...xs) + 32, h: Math.max(...ys) - Math.min(...ys) + 24 };
  }, []);

  const sel = BY[hover ?? pick];
  const selTests = sel.tests && tests ? sel.tests.reduce((a, t) => ({ passed: a.passed + (tests[t]?.passed ?? 0), failed: a.failed + (tests[t]?.failed ?? 0) }), { passed: 0, failed: 0 }) : null;

  return (
    <div data-testid="live-architecture" data-mode={mode}>
      {/* status + flows */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show one flow">
          <button type="button" onClick={() => setFlow(null)} aria-pressed={flow === null} className={cn("h-10 rounded-full border px-4 text-[14px] transition-colors", flow === null ? "border-ink bg-ink text-bg" : "border-hairline-strong bg-surface hover:border-ink/50")}>Everything</button>
          {FLOWS.map((f) => (
            <button key={f.id} type="button" data-testid={`flow-${f.id}`} onClick={() => setFlow(flow === f.id ? null : f.id)} aria-pressed={flow === f.id} className={cn("h-10 rounded-full border px-4 text-[14px] transition-colors", flow === f.id ? "border-ink bg-ink text-bg" : "border-hairline-strong bg-surface hover:border-ink/50")}>{f.label} flow</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span data-testid="arch-mode" className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3 font-mono text-[12px]",
            mode === "live" ? "border-good/40 bg-good-soft text-good" : mode === "replay" ? "border-warn/40 bg-warn-soft text-warn" : mode === "offline" ? "border-risk/40 bg-risk-soft text-risk" : "border-hairline text-muted-ink")}>
            <span className={cn("size-2 rounded-full", mode === "live" ? "bg-good nq-blink" : mode === "replay" ? "bg-warn" : mode === "offline" ? "bg-risk" : "bg-muted-foreground")} aria-hidden />
            {mode === "live" ? (lastLive ? "live · agents working" : "live · waiting for work") : mode === "replay" ? "replaying the last real run" : mode === "offline" ? "can't reach the API" : "connecting…"}
          </span>
          <button type="button" onClick={() => { setPaused((p) => !p); }} aria-label={paused ? "Resume" : "Pause"} className="grid size-9 place-items-center rounded-full border border-hairline-strong bg-surface hover:border-ink/50">{paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}</button>
          <button type="button" onClick={() => { liveAt.current = 0; startReplay(); }} aria-label="Replay the last run" className="grid size-9 place-items-center rounded-full border border-hairline-strong bg-surface hover:border-ink/50"><RotateCcw className="size-4" aria-hidden /></button>
        </div>
      </div>
      <p className="mt-3 min-h-6 text-[15px] text-muted-ink">{flow ? FLOWS.find((f) => f.id === flow)!.line : "Open the app in another tab and drop a document: each container wakes as its agent runs. Hover one to see what it does and how it is proven."}</p>

      <div className="mt-5 grid gap-5">
        {/* the yard */}
        <div className="relative overflow-hidden rounded-[16px] border border-hairline bg-surface-2/60">
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: "radial-gradient(circle at center, color-mix(in oklab, var(--ink) 18%, transparent) 0.9px, transparent 1.3px)", backgroundSize: "14px 14px" }} />
          <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="relative h-auto w-full" role="img" aria-label="NiryatIQ architecture: inbox, mailroom, reader, truth record, examiner, you, archivist, customs desk, HS model, clerk, dispatcher, API and XportPRO">
            {/* quay edge + water */}
            <Quay />
            {/* roads */}
            {LANES.map((l) => {
              const r = road(l); const on = inFlow(l);
              const d = `M${r.map((p) => p.join(",")).join(" L")}`;
              const hot = packets.some((p) => p.lane === l.id && now - p.born < 1400);
              return (
                <g key={l.id} opacity={on ? 1 : 0.18} style={{ transition: "opacity 300ms" }}>
                  <path d={d} fill="none" stroke="color-mix(in oklab, var(--ink) 14%, var(--surface))" strokeWidth={16} strokeLinejoin="round" strokeLinecap="round" />
                  <path d={d} fill="none" stroke="color-mix(in oklab, var(--ink) 7%, var(--surface))" strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" />
                  <path d={d} fill="none" stroke={hot ? "var(--signal)" : "var(--ink-muted)"} strokeOpacity={hot ? 1 : 0.55} strokeWidth={hot ? 2.6 : 1.4} strokeDasharray="7 7" className={hot ? "nq-flow" : undefined} />
                </g>
              );
            })}
            {/* containers, back to front */}
            {[...BLOCKS].sort((a, b) => (a.at[0] + a.at[1]) - (b.at[0] + b.at[1])).map((b) => (
              <Container key={b.id} b={b} lit={isLit(b.id)} bad={isBad(b.id)} dim={!modsInFlow.has(b.id)} selected={(hover ?? pick) === b.id}
                onEnter={() => setHover(b.id)} onLeave={() => setHover(null)} onPick={() => setPick(b.id)} />
            ))}
            {/* name flags float above the roofs, drawn last so nothing covers them */}
            {[...BLOCKS].sort((a, b) => (a.at[0] + a.at[1]) - (b.at[0] + b.at[1])).map((b) => (
              <Flag key={`f-${b.id}`} b={b} lit={isLit(b.id)} bad={isBad(b.id)} dim={!modsInFlow.has(b.id)} selected={(hover ?? pick) === b.id} runs={runs[b.id] ?? 0} />
            ))}
            {/* moving work */}
            <AnimatePresence>
              {packets.filter((p) => now - p.born < 1400).map((p) => {
                const l = LANES.find((x) => x.id === p.lane); if (!l) return null;
                const r = road(l);
                return (
                  <motion.g key={p.key} initial={{ x: r[0][0], y: r[0][1], opacity: 0 }} animate={{ x: r.map((q) => q[0]), y: r.map((q) => q[1]), opacity: [0, 1, 1, 0] }} transition={{ duration: 1.3, ease: "easeInOut" }}>
                    <PacketCube />
                  </motion.g>
                );
              })}
            </AnimatePresence>
          </svg>
          <div className="pointer-events-none absolute bottom-3 left-4 flex flex-wrap gap-3 font-mono text-[11.5px] text-muted-ink">
            {([["agent", "agent"], ["core", "core record"], ["ml", "model"], ["human", "person"], ["edge", "edge"]] as const).map(([k, label]) => <span key={k} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[2px]" style={{ background: TONE[k].top }} />{label}</span>)}
          </div>
        </div>

        {/* card + log */}
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <section aria-live="polite" data-testid="arch-card" className="rounded-[14px] border border-hairline bg-surface p-5">
            <p className="flex items-center justify-between font-mono text-[12px] text-muted-ink"><span>{sel.kind === "core" ? "core" : sel.kind === "ml" ? "model" : sel.kind === "human" ? "person" : sel.kind === "edge" ? "edge" : "agent"}</span>{isLit(sel.id) && <span className="inline-flex items-center gap-1 text-signal"><Radio className="size-3.5" aria-hidden />running now</span>}</p>
            <h3 className="mt-1 font-display text-[30px] leading-tight">{sel.name}</h3>
            <p className="mt-2 text-[15px] leading-6 text-muted-ink">{sel.does}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4 text-[13px]">
              <div><dt className="text-muted-ink">Runs seen here</dt><dd className="mt-0.5 font-mono text-[18px] tabular">{runs[sel.id] ?? 0}</dd></div>
              <div><dt className="text-muted-ink">Unit tests</dt><dd className="mt-0.5 font-mono text-[18px] tabular">{selTests ? <>{selTests.passed}<span className="text-[12px] text-muted-ink"> pass{selTests.failed ? ` · ${selTests.failed} fail` : ""}</span></> : "—"}</dd></div>
            </dl>
            {sel.code && <p className="mt-3 truncate font-mono text-[12px] text-muted-ink" title={sel.code}>{sel.code}</p>}
            {sel.proof && <Link href={sel.proof.href} className="mt-3 inline-flex h-9 items-center gap-1 text-[14px] font-medium text-signal hover:underline">{sel.proof.label} <ArrowUpRight className="size-3.5" aria-hidden /></Link>}
          </section>

          <section aria-label="What the system is doing" className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] bg-[#0d0f13] text-[#e9eaee]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 font-mono text-[11.5px] text-white/55">
              <span>GET /api/v1/system/pulse · 1.5 s</span><span>{log.length} lines</span>
            </div>
            <ol data-testid="arch-log" className="h-[248px] space-y-0.5 overflow-hidden px-4 py-3 font-mono text-[12.5px] leading-[22px]" aria-label="Recent agent runs, newest first">
              {log.length === 0 && <li className="text-white/45">{mode === "offline" ? "The API is not reachable." : "Waiting for the first run…"}</li>}
              {log.slice(0, 10).map((l) => (
                <motion.li key={l.key} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2">
                  <span className="shrink-0 text-white/40">{new Date(l.at).toLocaleTimeString("en-GB", { hour12: false })}</span>
                  <span className={cn("w-[88px] shrink-0 truncate uppercase", l.failed ? "text-[#f3a397]" : l.replay ? "text-white/55" : "text-[#9fb0ff]")}>{BY[l.mod].tag ?? BY[l.mod].name}</span>
                  <span className={cn("min-w-0 truncate", l.replay ? "text-white/55" : "text-white/90")}>{l.text}{l.ref ? <span className="text-white/40"> · {l.ref}</span> : null}</span>
                </motion.li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

const TONE = {
  agent: { top: "var(--surface)", left: "color-mix(in oklab, var(--surface) 88%, var(--ink))", right: "color-mix(in oklab, var(--surface) 78%, var(--ink))" },
  core: { top: "color-mix(in oklab, var(--brand) 14%, var(--surface))", left: "color-mix(in oklab, var(--brand) 22%, var(--surface))", right: "color-mix(in oklab, var(--brand) 30%, var(--surface))" },
  ml: { top: "color-mix(in oklab, var(--stamp) 12%, var(--surface))", left: "color-mix(in oklab, var(--stamp) 20%, var(--surface))", right: "color-mix(in oklab, var(--stamp) 28%, var(--surface))" },
  human: { top: "color-mix(in oklab, var(--good) 14%, var(--surface))", left: "color-mix(in oklab, var(--good) 22%, var(--surface))", right: "color-mix(in oklab, var(--good) 30%, var(--surface))" },
  edge: { top: "var(--surface-2)", left: "color-mix(in oklab, var(--surface-2) 86%, var(--ink))", right: "color-mix(in oklab, var(--surface-2) 76%, var(--ink))" },
} as const;
const LIT = { top: "var(--brand)", left: "color-mix(in oklab, var(--brand) 78%, black)", right: "color-mix(in oklab, var(--brand) 62%, black)" };
const BAD = { top: "var(--risk)", left: "color-mix(in oklab, var(--risk) 78%, black)", right: "color-mix(in oklab, var(--risk) 62%, black)" };

function Container({ b, lit, bad, dim, selected, onEnter, onLeave, onPick }: { b: Block; lit: boolean; bad: boolean; dim: boolean; selected: boolean; onEnter: () => void; onLeave: () => void; onPick: () => void }) {
  const [x, y] = b.at, [w, d, h] = b.size;
  const t = bad ? BAD : lit ? LIT : TONE[b.kind ?? "agent"];
  const top = [P(x, y, h), P(x + w, y, h), P(x + w, y + d, h), P(x, y + d, h)];
  const right = [P(x + w, y, 0), P(x + w, y + d, 0), P(x + w, y + d, h), P(x + w, y, h)];
  const front = [P(x, y + d, 0), P(x + w, y + d, 0), P(x + w, y + d, h), P(x, y + d, h)];
  const ribs = Math.max(3, Math.round(w * 3));
  const stroke = selected ? "var(--ink)" : "color-mix(in oklab, var(--ink) 30%, transparent)";
  const shadow = [P(x + 0.15, y + 0.25), P(x + w + 0.35, y + 0.25), P(x + w + 0.35, y + d + 0.45), P(x + 0.15, y + d + 0.45)];
  return (
    <g data-testid={`mod-${b.id}`} data-lit={lit ? "true" : undefined} role="button" tabIndex={0} aria-label={`${b.name}: ${b.role}`} aria-pressed={selected}
      onMouseEnter={onEnter} onMouseLeave={onLeave} onFocus={onEnter} onBlur={onLeave} onClick={onPick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(); } }}
      className="cursor-pointer outline-none" opacity={dim ? 0.28 : 1} style={{ transition: "opacity 300ms" }}>
      <polygon points={pts(shadow)} fill="var(--ink)" opacity={0.07} />
      {lit && <ellipse cx={P(x + w / 2, y + d / 2)[0]} cy={P(x + w / 2, y + d / 2)[1]} rx={(w + d) * S * 0.62} ry={(w + d) * S * 0.32} fill="var(--brand)" opacity={0.16} className="nq-glow" />}
      <polygon points={pts(right)} fill={t.right} stroke={stroke} strokeWidth={1} style={{ transition: "fill 250ms" }} />
      <polygon points={pts(front)} fill={t.left} stroke={stroke} strokeWidth={1} style={{ transition: "fill 250ms" }} />
      {/* corrugation: it is a container */}
      {Array.from({ length: ribs }).map((_, i) => { const fx = x + ((i + 0.5) * w) / ribs; const a = P(fx, y + d, 0.08), c = P(fx, y + d, h - 0.08); return <line key={`f${i}`} x1={a[0]} y1={a[1]} x2={c[0]} y2={c[1]} stroke={lit || bad ? "rgb(255 255 255 / 0.22)" : "color-mix(in oklab, var(--ink) 12%, transparent)"} />; })}
      {Array.from({ length: Math.max(2, Math.round(d * 2.4)) }).map((_, i, arr) => { const fy = y + ((i + 0.5) * d) / arr.length; const a = P(x + w, fy, 0.08), c = P(x + w, fy, h - 0.08); return <line key={`r${i}`} x1={a[0]} y1={a[1]} x2={c[0]} y2={c[1]} stroke={lit || bad ? "rgb(255 255 255 / 0.18)" : "color-mix(in oklab, var(--ink) 10%, transparent)"} />; })}
      <polygon points={pts(top)} fill={t.top} stroke={stroke} strokeWidth={selected ? 1.6 : 1} style={{ transition: "fill 250ms" }} />
      {b.kind === "core" && [0.7, 1.4].map((z) => { const a = P(x, y + d, z), c = P(x + w, y + d, z), e = P(x + w, y, z); return <polyline key={z} points={pts([a, c, e])} fill="none" stroke={lit ? "rgb(255 255 255 / 0.5)" : "color-mix(in oklab, var(--brand) 40%, transparent)"} strokeWidth={1.2} />; })}
    </g>
  );
}

function PacketCube() {
  const s = 0.34;
  const top = [P(-s, -s, s * 2), P(s, -s, s * 2), P(s, s, s * 2), P(-s, s, s * 2)];
  const right = [P(s, -s, 0), P(s, s, 0), P(s, s, s * 2), P(s, -s, s * 2)];
  const front = [P(-s, s, 0), P(s, s, 0), P(s, s, s * 2), P(-s, s, s * 2)];
  return (
    <g>
      <ellipse cx={0} cy={4} rx={16} ry={8} fill="var(--signal)" opacity={0.25} />
      <polygon points={pts(right)} fill="color-mix(in oklab, var(--brand) 62%, black)" />
      <polygon points={pts(front)} fill="color-mix(in oklab, var(--brand) 80%, black)" />
      <polygon points={pts(top)} fill="var(--signal)" />
    </g>
  );
}

/** A name flag above a container: a pill with a leader line to the roof; brand when the module is running. */
function Flag({ b, lit, bad, dim, selected, runs }: { b: Block; lit: boolean; bad: boolean; dim: boolean; selected: boolean; runs: number }) {
  const [x, y] = b.at, [w, d, h] = b.size;
  const [rx, ry] = P(x + w / 2, y + d / 2, h);
  const lift = 36;
  const tw = b.name.length * 8.6 + 26 + (runs ? 30 : 0);
  const fill = bad ? "var(--risk)" : lit ? "var(--brand)" : "var(--surface)";
  const ink = bad || lit ? "white" : "var(--ink)";
  return (
    <g aria-hidden opacity={dim ? 0.3 : 1} style={{ transition: "opacity 300ms" }} pointerEvents="none">
      <line x1={rx} y1={ry} x2={rx} y2={ry - lift + 13} stroke={lit ? "var(--brand)" : "color-mix(in oklab, var(--ink) 35%, transparent)"} strokeWidth={1} />
      <circle cx={rx} cy={ry} r={2.2} fill={lit ? "var(--brand)" : "var(--ink-muted)"} />
      <rect x={rx - tw / 2} y={ry - lift - 13} width={tw} height={26} rx={13} fill={fill} stroke={selected ? "var(--ink)" : lit || bad ? "transparent" : "var(--hairline-strong)"} strokeWidth={selected ? 1.5 : 1} style={{ transition: "fill 250ms" }} />
      <text x={rx - tw / 2 + 13} y={ry - lift + 5} fontSize={14.5} fontWeight={600} fill={ink} style={{ fontFamily: "var(--font-sans)" }}>{b.name}</text>
      {runs > 0 && <g>
        <rect x={rx + tw / 2 - 35} y={ry - lift - 8} width={28} height={16} rx={8} fill={lit || bad ? "rgb(255 255 255 / 0.22)" : "var(--surface-2)"} />
        <text x={rx + tw / 2 - 21} y={ry - lift + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={ink} style={{ fontFamily: "var(--font-mono)" }}>{runs > 99 ? "99+" : runs}</text>
      </g>}
    </g>
  );
}

/** The yard sits on a diorama base: a concrete quay with depth, and water along the front edge. */
const BASE: [number, number, number, number] = [-0.7, -4.7, 23.5, 5.6];
const BASE_H = 0.4, WATER = 1.1;
function Quay() {
  const [x0, y0, x1, y1] = BASE;
  const top = [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)];
  const right = [P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, -BASE_H), P(x1, y0, -BASE_H)];
  const front = [P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, -BASE_H), P(x0, y1, -BASE_H)];
  const water = [P(x0, y1, -BASE_H * 0.7), P(x1, y1, -BASE_H * 0.7), P(x1, y1 + WATER, -BASE_H * 0.7), P(x0, y1 + WATER, -BASE_H * 0.7)];
  const grid: React.ReactNode[] = [];
  for (let gx = Math.ceil(x0); gx < x1; gx += 2) { const a = P(gx, y0), c = P(gx, y1); grid.push(<line key={`gx${gx}`} x1={a[0]} y1={a[1]} x2={c[0]} y2={c[1]} stroke="color-mix(in oklab, var(--ink) 6%, transparent)" />); }
  for (let gy = Math.ceil(y0); gy < y1; gy += 2) { const a = P(x0, gy), c = P(x1, gy); grid.push(<line key={`gy${gy}`} x1={a[0]} y1={a[1]} x2={c[0]} y2={c[1]} stroke="color-mix(in oklab, var(--ink) 6%, transparent)" />); }
  // bollards along the quay edge
  const bollards = Array.from({ length: 12 }).map((_, i) => { const q = P(x0 + 1 + i * ((x1 - x0 - 2) / 11), y1 - 0.25, 0); return <circle key={i} cx={q[0]} cy={q[1] - 2} r={2.6} fill="var(--ink-muted)" opacity={0.5} />; });
  return (
    <g aria-hidden>
      <polygon points={pts(water)} fill="color-mix(in oklab, var(--brand) 13%, var(--surface-2))" />
      {[0.45, 0.95].map((o) => { const a = P(x0 + 0.4, y1 + o, -BASE_H * 0.7), c = P(x1 - 0.4, y1 + o, -BASE_H * 0.7); return <line key={o} x1={a[0]} y1={a[1]} x2={c[0]} y2={c[1]} stroke="color-mix(in oklab, var(--brand) 40%, transparent)" strokeDasharray="12 16" className="nq-wave-x" />; })}
      <polygon points={pts(front)} fill="color-mix(in oklab, var(--surface) 80%, var(--ink))" stroke="var(--hairline-strong)" />
      <polygon points={pts(right)} fill="color-mix(in oklab, var(--surface) 70%, var(--ink))" stroke="var(--hairline-strong)" />
      <polygon points={pts(top)} fill="var(--surface)" stroke="var(--hairline-strong)" />
      {grid}
      {bollards}
    </g>
  );
}
