"use client";

import { Anchor, Check, Landmark, Mail, ShieldAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CenterHeading, FactRow, Flow, StoryFrame, useBeats } from "./StoryFrame";

/**
 * Section 3, the problem, in three steps (SHP-118's real slip: the packing list says 4,800, every other paper 5,000).
 * 1 the same number is typed onto nine papers; 2 one of them slips and the set goes out anyway; 3 it is found at the port.
 * No invented costs: the last step names who stops the shipment, not a rupee figure.
 */
const STEPS = [
  { id: "typed", tab: "Typed nine times", ms: 4200 },
  { id: "slip", tab: "One slips", ms: 4600 },
  { id: "port", tab: "Found at the port", ms: 5200 },
] as const;

const PAPERS = ["PO", "PI", "CI", "PL", "SI", "GST", "SUP", "LC", "CHK"] as const;
const TYPE_AT = PAPERS.map((_, i) => 500 + i * 260);

export function ProblemStack() {
  return (
    <div>
      <CenterHeading eyebrow="The problem · one shipment" title="One fact. Nine papers. One typo."
        lead="An exporter types the same quantity onto every document. One slip, and the shipment stops at the port." />
      <StoryFrame steps={STEPS} label="SHP-118" testid="problem">
        {(step) => step === 0 ? <Typed /> : step === 1 ? <Slip /> : <Port />}
      </StoryFrame>
      <FactRow items={[
        { title: "Typed nine times", text: "By different people, in different files, on different days." },
        { title: "Caught too late", text: "Usually by customs or the bank, with the container already waiting." },
        { title: "Caught first", text: <>NiryatIQ reads all nine and compares them <a href="#how" className="text-ink underline decoration-hairline-strong underline-offset-4 hover:decoration-ink">before anything is sent</a>.</> },
      ]} />
    </div>
  );
}

/* ---------------------------------------------------------------- pieces */

function Tile({ code, state, value }: { code: string; state: "empty" | "ok" | "bad"; value?: string }) {
  return (
    <div data-testid={`paper-${code}`} data-bad={state === "bad" ? "true" : undefined}
      className={cn("relative rounded-[6px] border px-1.5 pb-1.5 pt-1 transition-[border-color,background-color] duration-300",
        state === "bad" ? "border-v-mismatch bg-v-mismatch-soft" : state === "ok" ? "border-hairline-strong bg-surface" : "border-dashed border-hairline-strong bg-surface-2/60")}>
      <p className="flex items-center justify-between font-mono text-[10px] font-semibold text-muted-ink">
        {code}
        {state === "ok" && <Check className="stamp-in size-3 text-v-match" strokeWidth={3} aria-hidden />}
        {state === "bad" && <X className="stamp-in size-3 text-v-mismatch" strokeWidth={3} aria-hidden />}
      </p>
      <p className={cn("mt-0.5 h-[16px] font-mono text-[11.5px] font-semibold tabular", state === "bad" ? "text-v-mismatch" : "text-ink")}>
        {state === "empty" ? <span className="text-muted-ink/60">····</span> : <span className="stamp-in inline-block">{value}</span>}
      </p>
    </div>
  );
}

function Stamp({ children, on }: { children: React.ReactNode; on: boolean }) {
  return (
    <span className={cn("inline-block -rotate-6 rounded-[4px] border-2 border-v-mismatch px-2 py-0.5 font-mono text-[13px] font-bold uppercase tracking-[0.12em] text-v-mismatch transition-[opacity,transform] duration-300",
      on ? "scale-100 opacity-100" : "scale-125 opacity-0")}>{children}</span>
  );
}

/* ---------------------------------------------------------------- 1 typed */

function Typed() {
  const n = useBeats(TYPE_AT);
  return (
    <Flow cards={[
      <Card key="a" title="the order · email" caption="The buyer orders 5,000 T-shirts.">
        <div className="rounded-[8px] border border-hairline-strong bg-surface-2/50 p-3 text-[13px]">
          <p className="flex items-center gap-2 text-muted-ink"><Mail className="size-3.5" aria-hidden /> Thames Street Apparel</p>
          <p className="mt-2 leading-6">Please ship <span className="rounded-[3px] bg-brand-soft px-1 font-mono font-semibold text-signal">5,000</span> T-shirts, white and navy, by sea to London.</p>
        </div>
      </Card>,
      <Card key="b" title="your team" tone="brand" caption="Someone types 5,000 onto each paper.">
        <div className="grid grid-cols-3 gap-1.5" data-testid="paper-stack" data-beat="0">
          {PAPERS.map((p, i) => <Tile key={p} code={p} state={i < n ? "ok" : "empty"} value="5,000" />)}
        </div>
      </Card>,
      <Card key="c" title="nine papers" tone={n >= PAPERS.length ? "good" : "plain"} caption="For now, they all agree.">
        <p className="font-display text-[64px] leading-none tabular">{n}<span className="text-muted-ink/50"> / 9</span></p>
        <p className="mt-2 text-[14.5px] text-muted-ink">say quantity <span className="font-mono text-ink">5,000</span></p>
      </Card>,
    ]} />
  );
}

/* ---------------------------------------------------------------- 2 slip */

const TYPED = ["", "4", "4,", "4,8", "4,80", "4,800"];
function Slip() {
  const n = useBeats([400, 620, 840, 1060, 1280, 1900, 2600]);
  const text = TYPED[Math.min(n, 5)];
  const flagged = n >= 6;
  const sent = n >= 7;
  return (
    <Flow cards={[
      <Card key="a" title="packing list · 03-pl.xlsx" tone={flagged ? "risk" : "plain"} caption="Late at night, one cell gets 4,800.">
        <SheetMini value={text} caret={n < 6} bad={flagged} />
      </Card>,
      <Card key="b" title="the set" caption="Eight papers still say 5,000. Nobody re-reads all nine.">
        <div className="grid grid-cols-3 gap-1.5" data-testid="paper-stack" data-beat="1">
          {PAPERS.map((p) => <Tile key={p} code={p} state={p === "PL" && flagged ? "bad" : "ok"} value={p === "PL" && flagged ? "4,800" : "5,000"} />)}
        </div>
      </Card>,
      <Card key="c" title="sent" caption="The set goes to the CHA, the bank and the buyer.">
        <Plane flying={sent} />
      </Card>,
    ]} />
  );
}

function SheetMini({ value, caret, bad }: { value: string; caret: boolean; bad: boolean }) {
  return (
    <div className="overflow-hidden rounded-[6px] border border-hairline-strong font-mono text-[11.5px]">
      <div className="grid grid-cols-[28px_1.3fr_1fr] bg-surface-2 text-muted-ink">
        <span /><span className="border-l border-hairline px-1.5 py-1">G</span><span className="border-l border-hairline px-1.5 py-1">H</span>
      </div>
      {[12, 13, 14].map((r) => (
        <div key={r} className="grid grid-cols-[28px_1.3fr_1fr] border-t border-hairline">
          <span className="bg-surface-2 px-1.5 py-1 text-muted-ink">{r}</span>
          <span className="border-l border-hairline px-1.5 py-1 text-muted-ink">{r === 14 ? "Total pcs" : "…"}</span>
          {r === 14
            ? <span className={cn("border-l px-1.5 py-1 font-semibold", bad ? "border-v-mismatch bg-v-mismatch-soft text-v-mismatch ring-1 ring-inset ring-v-mismatch" : "border-hairline bg-brand-soft ring-1 ring-inset ring-brand")}>{value}{caret && <span className="nq-caret ml-px inline-block h-3 w-px translate-y-0.5 bg-ink" aria-hidden />}</span>
            : <span className="border-l border-hairline px-1.5 py-1 text-muted-ink">…</span>}
        </div>
      ))}
    </div>
  );
}

function Plane({ flying }: { flying: boolean }) {
  return (
    <svg viewBox="0 0 220 120" className="h-[130px] w-full" aria-label="Illustration: the papers are sent">
      <path d="M14 96 C 70 96, 90 40, 150 46 S 200 30, 208 20" className="stroke-ink/25" strokeWidth="1.5" strokeDasharray="4 5" fill="none" />
      <g className="transition-transform duration-[1400ms] ease-[var(--ease)]" style={{ transform: flying ? "translate(150px, -64px)" : "none" }}>
        <g transform="translate(14 86)">
          <path d="M0 10 L34 0 L24 22 L17 13 Z" className="fill-surface stroke-ink" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M17 13 L34 0" className="stroke-ink" strokeWidth="1.2" />
        </g>
      </g>
      {flying && ["CHA", "Bank", "Buyer"].map((t, i) => (
        <text key={t} x={120 + i * 30} y={92 + i * 10} className="pop-in fill-muted-ink font-mono text-[10px]" style={{ animationDelay: `${900 + i * 150}ms` }}>{t}</text>
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------------- 3 port */

function Port() {
  const n = useBeats([500, 1300, 2100, 2900, 3700]);
  return (
    <div data-testid="problem-cost">
      <Flow cards={[
        <Card key="a" title="customs" tone={n >= 2 ? "risk" : "plain"} caption="Asks why the quantities differ. The shipment is held." testid="cost-customs">
          <Icon i={ShieldAlert} />
          <p className={cn("mt-3 font-mono text-[12.5px] leading-5 transition-opacity duration-300", n >= 1 ? "opacity-100" : "opacity-0")}>packing list <b className="text-v-mismatch">4,800</b><br />invoice <b>5,000</b></p>
          <div className="mt-3"><Stamp on={n >= 2}>Held</Stamp></div>
        </Card>,
        <Card key="b" title="bank · letter of credit" tone={n >= 3 ? "risk" : "plain"} caption="Finds the papers disagree. The payment is refused." testid="cost-bank">
          <Icon i={Landmark} />
          <p className={cn("mt-3 font-mono text-[12.5px] leading-5 transition-opacity duration-300", n >= 2 ? "opacity-100" : "opacity-0")}>documents must agree<br />with each other</p>
          <div className="mt-3"><Stamp on={n >= 3}>Refused</Stamp></div>
        </Card>,
        <Card key="c" title="port" tone={n >= 4 ? "risk" : "plain"} caption="The container waits. Charges run every day." testid="cost-port">
          <Container days={Math.max(0, n - 2)} />
        </Card>,
      ]} />
    </div>
  );
}

function Icon({ i: I }: { i: typeof Anchor }) {
  return <span className="grid size-10 place-items-center rounded-full border border-hairline-strong bg-surface-2"><I className="size-5 text-ink" strokeWidth={1.75} aria-hidden /></span>;
}

function Container({ days }: { days: number }) {
  return (
    <div className="flex items-end gap-4">
      <svg viewBox="0 0 120 70" className="h-[84px] w-[140px] shrink-0" aria-hidden>
        <path d="M2 66h116" className="stroke-ink/40" strokeWidth="1.5" />
        <rect x="10" y="22" width="90" height="42" rx="2" className="fill-brand-soft stroke-ink" strokeWidth="1.5" />
        {[22, 34, 46, 58, 70, 82].map((x) => <path key={x} d={`M${x} 27v32`} className="stroke-ink/35" strokeWidth="1.2" />)}
        <g className="nq-sway" style={{ transformOrigin: "55px 4px" }}>
          <path d="M55 4v12" className="stroke-ink/50" strokeWidth="1.2" />
          <path d="M40 22l15-6 15 6" className="stroke-ink/50" strokeWidth="1.2" fill="none" />
        </g>
      </svg>
      <div>
        <p className="font-display text-[44px] leading-none tabular">day {Math.max(1, days)}</p>
        <p className="mt-1 font-mono text-[12px] text-muted-ink">{days > 0 ? "waiting at the port" : "arrives at the port"}</p>
      </div>
    </div>
  );
}
