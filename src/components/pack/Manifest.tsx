"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { toast } from "sonner";
import { Check, FileText, RotateCcw, Volume2 } from "lucide-react";
import type { AlertItem, Country, DocItem, FlagItem, FtaItem, HSLine, IncentiveItem, PackEvent } from "@/lib/schema";
import { getDocCheck, getShipment, getTicks, setTicks, type DocCheck, type Shipment } from "@/lib/store";
import { formatHs } from "@/lib/hs-format";
import { formatINR, formatNum } from "@/lib/format";
import { SourceChip } from "./SourceChip";
import { HowTo } from "@/components/landing/HowTo";

const EASE = [0.22, 1, 0.36, 1] as const;

type Head = { hs: HSLine; country: Country; rules_as_of: string };
type State = {
  head: Head | null;
  summary: { en: string; hi: string } | null;
  alerts: AlertItem[];
  docs: DocItem[];
  flags: FlagItem[];
  incentives: IncentiveItem[];
  fta: FtaItem | null;
  done: boolean;
  error: string | null;
};
const INITIAL: State = { head: null, summary: null, alerts: [], docs: [], flags: [], incentives: [], fta: null, done: false, error: null };

export function Manifest({ id }: { id: string }) {
  const [shipment, setShipment] = useState<Shipment | null | undefined>(undefined);
  const [st, setSt] = useState<State>(INITIAL);
  const [ticks, setTickState] = useState<string[]>([]);
  const started = useRef(false);
  const [docCheck, setDocCheckState] = useState<DocCheck | null>(null);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [speaking, setSpeaking] = useState(false);
  const speak = () => {
    if (!st.summary || typeof speechSynthesis === "undefined") return;
    if (speaking) { speechSynthesis.cancel(); setSpeaking(false); return; }
    const u = new SpeechSynthesisUtterance(st.summary[lang]);
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    u.onend = () => setSpeaking(false);
    setSpeaking(true);
    speechSynthesis.speak(u);
  };

  useEffect(() => {
    setShipment(getShipment(id));
    setTickState(getTicks(id));
    setDocCheckState(getDocCheck(id));
  }, [id]);

  const run = useCallback(async (s: Shipment) => {
    setSt(INITIAL);
    try {
      const res = await fetch("/api/pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: s.product,
          destination: s.destination,
          mode: s.mode,
          fob_inr: s.fob_inr,
          qty: s.qty,
          unit: s.unit,
          msme: s.msme,
          hs8: s.hs8,
        }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Could not build the pack.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) if (line.trim()) apply(JSON.parse(line) as PackEvent);
      }
    } catch (e) {
      setSt((x) => ({ ...x, error: (e as Error).message }));
    }
    function apply(ev: PackEvent) {
      setSt((x) => {
        switch (ev.type) {
          case "start":
            return { ...x, head: ev.data };
          case "summary":
            return { ...x, summary: ev.data };
          case "alert":
            return { ...x, alerts: [...x.alerts, ev.data] };
          case "document":
            return { ...x, docs: [...x.docs, ev.data] };
          case "flag":
            return { ...x, flags: [...x.flags, ev.data] };
          case "incentive":
            return { ...x, incentives: [...x.incentives, ev.data] };
          case "fta":
            return { ...x, fta: ev.data };
          case "done":
            return { ...x, done: true };
          case "error":
            return { ...x, error: ev.data };
        }
      });
    }
  }, []);

  useEffect(() => {
    if (shipment && !started.current) {
      started.current = true;
      void run(shipment);
    }
  }, [shipment, run]);

  useEffect(() => {
    if (st.done) toast.success("Readiness pack ready", { description: `${st.docs.length} documents · ${st.flags.length} flags` });
  }, [st.done, st.docs.length, st.flags.length]);

  const toggle = (docId: string) => {
    setTickState((t) => {
      const next = t.includes(docId) ? t.filter((x) => x !== docId) : [...t, docId];
      setTicks(id, next);
      return next;
    });
  };

  const score = useMemo(() => {
    if (!st.docs.length) return 0;
    const done = st.docs.filter((d) => ticks.includes(d.id)).length;
    const base = (done / st.docs.length) * 100;
    const penalty = st.flags.filter((f) => f.severity === "block").length * 15;
    return Math.max(0, Math.round(base - penalty));
  }, [st.docs, st.flags, ticks]);
  const money = st.incentives.reduce((s, i) => s + (i.eligible && i.amount_inr ? i.amount_inr : 0), 0);
  const left = st.docs.filter((d) => !ticks.includes(d.id)).length;

  if (shipment === undefined) return <div className="min-h-[60vh]" />;
  if (shipment === null)
    return (
      <div className="mx-auto max-w-[640px] px-5 py-24">
        <h1 className="text-[28px] font-medium">We can&apos;t find that shipment</h1>
        <p className="mt-2 text-muted-ink">Shipments are saved in this browser. Start a new one, or open a demo pack.</p>
        <div className="mt-6 flex gap-4">
          <Link href="/start" className="inline-flex h-12 items-center rounded-[10px] bg-brand px-5 font-medium text-brand-ink">
            Start a shipment
          </Link>
          <Link href="/ship/demo-ramesh" className="inline-flex h-12 items-center text-ink underline underline-offset-4">
            Open a demo pack
          </Link>
        </div>
      </div>
    );

  const groups: { key: DocItem["class"]; title: string; note: string }[] = [
    { key: "mandatory", title: "Every export needs these", note: "Core documents and registrations" },
    { key: "conditional", title: "Needed for this product", note: "Because of what you ship and what you claim" },
    { key: "destination", title: "Needed at the destination", note: `Asked for by ${st.head?.country.name ?? "the importing country"}` },
  ];

  return (
    <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-5 pb-24 pt-8 md:grid-cols-12 md:px-8 md:pt-12">
      {/* Side rail first on mobile as a compact bar */}
      <aside className="md:order-2 md:col-span-4">
        <div className="sticky top-[72px] grid gap-4">
          <div className="rounded-[14px] border border-hairline bg-surface p-5">
            <div className="flex items-center gap-5">
              <ScoreDial value={score} ready={st.done} />
              <div>
                <p className="text-[14px] text-muted-ink">Readiness</p>
                <p className="text-[15px] leading-5">
                  {!st.done ? "Checking rules" : left === 0 ? "All documents ticked" : `${left} of ${st.docs.length} documents left`}
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-[14px] border border-hairline bg-surface p-5" data-testid="money-card">
            <p className="text-[14px] text-muted-ink">Money on the table</p>
            <p className="mt-1 font-mono text-[30px] font-medium leading-9 tracking-[-0.01em] tabular" data-testid="money-total" data-value={money}>
              <NumberFlow value={money} locales="en-IN" format={{ style: "currency", currency: "INR", maximumFractionDigits: 0 }} />
            </p>
            <p className="mt-1 text-[13px] text-muted-ink">Estimated export incentives for this shipment</p>
            {st.fta && st.fta.buyer_saving_inr > 0 && (
              <p className="mt-3 border-t border-hairline pt-3 text-[14px] leading-5">
                Your buyer also saves <span className="font-mono tabular">{formatINR(st.fta.buyer_saving_inr)}</span> in {st.head?.country.name} duty. Use it in your price talks.
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <Link
              href={`/documents?ship=${id}`}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[3px] bg-brand px-5 font-medium text-brand-ink transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98]"
            >
              <FileText className="size-[18px]" aria-hidden strokeWidth={1.5} /> Check my documents
            </Link>
            {docCheck && (
              <p className="text-center text-[13px]" data-testid="doccheck-status">
                {docCheck.issues === 0 ? <span className="text-good">Last check: documents agree</span> : <span className="text-risk">Last check: {docCheck.issues} issue{docCheck.issues > 1 ? "s" : ""} found</span>}
              </p>
            )}
            <button
              type="button"
              disabled={!st.done}
              onClick={() => download(shipment, st)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[3px] border border-hairline-strong px-5 text-[14px] transition-colors hover:bg-surface-2 disabled:opacity-45"
            >
              Download pack for my forwarder
            </button>
            <Link href={`/ask?ship=${id}`} className="inline-flex h-10 items-center justify-center text-[14px] text-ink underline decoration-hairline-strong underline-offset-4 hover:decoration-ink">
              Ask the rules about this pack
            </Link>
            <Link href="/start" className="inline-flex h-10 items-center justify-center text-[14px] text-ink underline decoration-hairline-strong underline-offset-4 hover:decoration-ink">
              Start another shipment
            </Link>
          </div>
          <div className="border border-hairline bg-surface p-4">
            <HowTo
              compact
              title="How to use this pack"
              steps={[
                { title: "Tick as you collect", do: "Tick each document when you have it.", see: "the score rising; ticks survive a reload." },
                { title: "Check a source", do: "Click a grey chip on any row, then Open source.", see: "the official page behind that line." },
                { title: "Check your paperwork", do: "Press Check my documents and add the invoice and packing list.", see: "any mismatch customs would spot." },
              ]}
            />
          </div>
        </div>
      </aside>

      <article className="md:order-1 md:col-span-8" aria-busy={!st.done}>
        <div className="paper overflow-hidden rounded-[14px] border border-hairline-strong bg-surface text-ink shadow-[0_1px_2px_rgb(9_9_11/0.04),0_24px_48px_-30px_rgb(9_9_11/0.18)]">
          <header className="border-b border-hairline-strong px-5 pb-5 pt-6 md:px-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[13px] text-muted-ink">Export readiness pack</p>
                <h1 className="mt-1 text-[24px] font-medium leading-8 tracking-[-0.01em] md:text-[28px] md:leading-9">{shipment.product}</h1>
              </div>
              <button
                type="button"
                onClick={() => {
                  started.current = true;
                  void run(shipment);
                }}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[8px] px-2 text-[13px] text-muted-ink hover:text-ink"
              >
                <RotateCcw className="size-3.5" aria-hidden strokeWidth={1.5} /> Re-run
              </button>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-[14px] sm:grid-cols-4">
              <Field label="HS code" mono value={formatHs(shipment.hs8)} />
              <Field label="Destination" value={st.head?.country.name ?? "…"} />
              <Field label="Mode" value={shipment.mode === "sea" ? "Sea" : "Air"} />
              <Field label="FOB" mono value={formatINR(shipment.fob_inr)} />
              <Field label="Quantity" mono value={`${formatNum(shipment.qty)} ${shipment.unit}`} />
              <Field label="Export policy" value={st.head?.hs.policy ?? "…"} />
              <Field label="Rules as of" mono value={st.head?.rules_as_of ?? "…"} />
              <Field label="Exporter" value={shipment.label} />
            </dl>
          </header>

          {st.error && (
            <p role="alert" className="mx-5 mt-5 rounded-[10px] border border-risk/25 bg-risk-soft px-4 py-3 text-[14px] text-risk md:mx-8">
              {st.error}
            </p>
          )}

          {st.summary && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="border-b border-hairline px-5 py-5 md:px-8"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="inline-flex rounded-[3px] border border-hairline-strong p-0.5 text-[12px]" role="group" aria-label="Summary language">
                  {([["en", "English"], ["hi", "हिन्दी"]] as const).map(([k, l]) => (
                    <button key={k} type="button" aria-pressed={lang === k} onClick={() => { setLang(k); if (speaking) { speechSynthesis.cancel(); setSpeaking(false); } }} className={`rounded-[2px] px-2.5 py-1 transition-colors ${lang === k ? "bg-ink text-bg" : "text-muted-ink hover:text-ink"}`}>
                      {l}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={speak} className="inline-flex items-center gap-1.5 text-[13px] text-muted-ink underline decoration-hairline-strong underline-offset-4 hover:text-ink">
                  <Volume2 className="size-3.5" aria-hidden strokeWidth={1.75} /> {speaking ? "Stop" : "Read aloud"}
                </button>
              </div>
              <p className="text-[16px] leading-7" data-testid="summary" lang={lang === "hi" ? "hi" : "en"}>
                {st.summary[lang]}
              </p>
            </motion.div>
          )}

          {st.alerts.length > 0 && (
            <Section title="Rule changes that affect this pack" note="Already reflected in the amounts and documents below">
              {st.alerts.map((a) => (
                <Row key={a.id} stamp="CHANGED" tone="warn">
                  <div data-testid="alert-row" data-alert={a.id}>
                    <p className="text-[16px] font-medium leading-6">{a.title}</p>
                    <p className="mt-0.5 max-w-[62ch] text-[14px] leading-5 text-muted-ink">{a.body}</p>
                    <div className="mt-2 flex items-center gap-2 text-[13px] text-muted-ink"><span className="font-mono">{a.date}</span><SourceChip id={a.source_id} /></div>
                  </div>
                </Row>
              ))}
            </Section>
          )}

          <div aria-live="polite">
            {st.flags.length > 0 && (
              <Section title="Watch out" note="Rules that can stop or cost this shipment">
                {st.flags.map((f) => (
                  <FlagRow key={f.id} f={f} />
                ))}
              </Section>
            )}

            {groups.map((g) => {
              const items = st.docs.filter((d) => d.class === g.key);
              if (!items.length) return null;
              return (
                <Section key={g.key} title={g.title} note={g.note}>
                  {items.map((d) => (
                    <DocRow key={d.id} d={d} ticked={ticks.includes(d.id)} onToggle={() => toggle(d.id)} />
                  ))}
                </Section>
              );
            })}

            {st.incentives.length > 0 && (
              <Section title="Incentives you can claim" note="Estimated on your FOB value. Claimed on the shipping bill.">
                {st.incentives.map((i) => (
                  <IncentiveRow key={i.scheme} i={i} />
                ))}
              </Section>
            )}

            {st.fta && (
              <Section title="Trade agreement" note={st.fta.agreement_name ?? `No trade agreement with ${st.fta.partner_name} for this code`}>
                <FtaRow f={st.fta} />
              </Section>
            )}
          </div>

          {!st.done && !st.error && (
            <div className="flex items-center gap-3 px-5 py-6 text-[14px] text-muted-ink md:px-8">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-stamp/50" />
                <span className="relative inline-flex size-2 rounded-full bg-stamp" />
              </span>
              Checking {shipment.mode === "sea" ? "sea" : "air"} export rules for {formatHs(shipment.hs8)}
            </div>
          )}
          {st.done && (
            <p className="border-t border-hairline-strong px-5 py-4 text-[13px] text-muted-ink md:px-8">
              Each line shows the rule behind it. Rates marked illustrative are placeholders until checked against the official schedule.
            </p>
          )}
        </div>
      </article>
    </div>
  );
}

function download(s: Shipment, st: State) {
  const pack = {
    shipment: { product: s.product, hs8: s.hs8, destination: s.destination, mode: s.mode, fob_inr: s.fob_inr, qty: s.qty, unit: s.unit },
    rules_as_of: st.head?.rules_as_of,
    summary: st.summary,
    rule_changes: st.alerts,
    flags: st.flags,
    documents: st.docs,
    incentives: st.incentives,
    trade_agreement: st.fta,
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `readiness-pack-${s.hs8}-${s.destination}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Pack downloaded", { description: "Send the JSON to your freight forwarder or customs broker." });
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted-ink">{label}</dt>
      <dd className={`truncate ${mono ? "font-mono tabular" : ""}`} title={value}>
        {value}
      </dd>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-hairline px-5 py-5 last:border-b-0 md:px-8">
      <h2 className="text-[17px] font-medium">{title}</h2>
      <p className="text-[13px] text-muted-ink">{note}</p>
      <ul className="mt-3 divide-y divide-hairline">{children}</ul>
    </section>
  );
}

function Row({ children, stamp, tone }: { children: React.ReactNode; stamp?: string; tone?: "stamp" | "risk" | "good" | "warn" }) {
  const reduce = useReducedMotion();
  const color = { stamp: "text-stamp border-stamp", risk: "text-risk border-risk", good: "text-good border-good", warn: "text-warn border-warn" }[tone ?? "stamp"];
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="relative flex gap-4 py-4"
    >
      <div className="min-w-0 flex-1">{children}</div>
      {stamp && (
        <motion.span
          aria-hidden
          initial={reduce ? false : { opacity: 0, scale: 1.25, rotate: -10 }}
          animate={{ opacity: 1, scale: 1, rotate: -4 }}
          transition={{ duration: 0.22, delay: 0.12, ease: EASE }}
          className={`hidden h-7 shrink-0 items-center self-start rounded-[4px] border-[1.5px] px-2 font-mono text-[11px] font-semibold tracking-[0.08em] sm:inline-flex ${color}`}
        >
          {stamp}
        </motion.span>
      )}
    </motion.li>
  );
}

function DocRow({ d, ticked, onToggle }: { d: DocItem; ticked: boolean; onToggle: () => void }) {
  return (
    <Row stamp={ticked ? "DONE" : d.class === "destination" ? "BUYER" : "REQUIRED"} tone={ticked ? "good" : "stamp"}>
      <div className="flex gap-3" data-testid="doc-row" data-doc={d.id}>
        <button
          type="button"
          role="checkbox"
          aria-checked={ticked}
          aria-label={`Mark "${d.title}" as ready`}
          onClick={onToggle}
          className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[5px] border transition-colors duration-150 ${
            ticked ? "border-good bg-good text-white" : "border-hairline-strong bg-bg hover:border-ink"
          }`}
        >
          {ticked && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}
        </button>
        <div className="min-w-0">
          <p className={`text-[16px] font-medium leading-6 ${ticked ? "text-muted-ink line-through decoration-hairline-strong" : ""}`}>{d.title}</p>
          <p className="mt-0.5 max-w-[62ch] text-[14px] leading-5 text-muted-ink">{d.why}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-ink">
            {d.issuer && <span>{d.issuer}</span>}
            {d.stage && <span>· {d.stage}</span>}
            <SourceChip id={d.source_id} />
          </div>
        </div>
      </div>
    </Row>
  );
}

function FlagRow({ f }: { f: FlagItem }) {
  const tone = f.severity === "block" ? "risk" : f.severity === "warn" ? "warn" : "stamp";
  return (
    <Row stamp={f.severity === "block" ? "ACTION" : "NOTE"} tone={tone}>
      <div data-testid="flag-row" data-flag={f.id} className={`border-l-2 pl-3 ${f.severity === "block" ? "border-risk" : f.severity === "warn" ? "border-warn" : "border-stamp"}`}>
        <p className="text-[16px] font-medium leading-6">{f.title}</p>
        <p className="mt-0.5 max-w-[62ch] text-[14px] leading-5 text-muted-ink">{f.why}</p>
        <div className="mt-2">
          <SourceChip id={f.source_id} />
        </div>
      </div>
    </Row>
  );
}

function IncentiveRow({ i }: { i: IncentiveItem }) {
  return (
    <Row stamp={i.eligible ? "CLAIM" : undefined} tone="good">
      <div data-testid="incentive-row" data-scheme={i.scheme} >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="text-[16px] font-medium leading-6">
            {i.name} <span className="font-normal text-muted-ink">· {i.long}</span>
          </p>
          {i.amount_inr !== null && <p className="font-mono text-[16px] tabular text-good">{formatINR(i.amount_inr)}</p>}
        </div>
        <p className="mt-0.5 font-mono text-[13px] text-muted-ink">{i.formula}</p>
        {i.eligible && <p className="mt-1 max-w-[62ch] text-[14px] leading-5 text-muted-ink">{i.claim}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted-ink">
          {!i.verified && <span className="rounded-[6px] bg-warn-soft px-2 py-0.5 text-warn">Illustrative rate</span>}
          {i.valid_until && <span>Valid until {i.valid_until}</span>}
          {i.note && i.verified && <span>{i.note}</span>}
          <SourceChip id={i.source_id} />
        </div>
      </div>
    </Row>
  );
}

function FtaRow({ f }: { f: FtaItem }) {
  return (
    <Row stamp={f.buyer_saving_inr > 0 ? "0% DUTY" : undefined} tone="good">
      <div data-testid="fta-row">
        <div className="grid grid-cols-3 gap-4 text-[14px]">
          <div>
            <p className="text-[12px] text-muted-ink">Normal duty</p>
            <p className="font-mono text-[18px] tabular">{f.mfn_pct ?? "–"}%</p>
          </div>
          <div>
            <p className="text-[12px] text-muted-ink">With agreement</p>
            <p className="font-mono text-[18px] tabular">{f.pref_pct === null ? "–" : `${f.pref_pct}%`}</p>
          </div>
          <div>
            <p className="text-[12px] text-muted-ink">Buyer saves</p>
            <p className="font-mono text-[18px] tabular text-good">{formatINR(f.buyer_saving_inr)}</p>
          </div>
        </div>
        {f.note && <p className="mt-2 max-w-[62ch] text-[14px] leading-5 text-muted-ink">{f.note}</p>}
        <div className="mt-2 flex items-center gap-2 text-[13px]">
          {!f.verified && <span className="rounded-[6px] bg-warn-soft px-2 py-0.5 text-warn">Illustrative rate</span>}
          <SourceChip id={f.source_id} />
        </div>
      </div>
    </Row>
  );
}

function ScoreDial({ value, ready }: { value: number; ready: boolean }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[68px]" role="img" aria-label={`Readiness ${value} out of 100`}>
      <svg viewBox="0 0 64 64" className="size-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="6" />
        <motion.circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="var(--brand)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * (ready ? value : 0)) / 100 }}
          transition={{ duration: 0.6, ease: EASE }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-[18px] font-medium tabular" data-testid="score" data-value={ready ? value : 0}>
        <NumberFlow value={ready ? value : 0} />
      </span>
    </div>
  );
}
