import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { Frame } from "@/components/landing/Frame";
import { SitePageHeader } from "@/components/site/SitePageHeader";
import { Table } from "@/components/site/Proof";
import { DataTag } from "@/components/kit";
import { Heading } from "@/components/landing/kit";
import { CREDITS } from "@/content/credits";
import { SOURCES } from "@/content/sources";
import { FAQ } from "@/content/faq";

export const metadata: Metadata = { title: "Trust and limits · NiryatIQ", description: "What NiryatIQ cannot do, where every rule comes from, which numbers are still unverified, and what we reuse." };

function readJson<T>(rel: string): T | null {
  try { return JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), rel), "utf8")) as T; } catch { return null; }
}
type Rate = { scheme: string; hs8: string; rate_pct: number; verified: boolean; source_id: string; note?: string };
type Fx = { asOf: string; rates: Record<string, { inr: number; verified: boolean; source: string }> };
type Cost = { value: number; unit: string; source: string; verified: boolean };

const LIMITS: [string, string][] = [
  ["The model suggests. It does not decide.", "Its top three are shown, and it abstains below a confidence threshold. On Indian exporter wording it is weaker, and we show that."],
  ["Rules decide. Rules are data.", "A language model reads the papers. A rule compares them. No model says whether two values match or a shipment can go."],
  ["Some numbers are placeholders.", "Incentive rates, the customs exchange rate and cost constants are not yet confirmed. Each carries verified:false wherever it shows."],
  ["The data is made up.", "Every shipment, party and bank in the demo is synthetic. Nothing customer-related is stored."],
];

export default function Trust() {
  const rates = readJson<Rate[]>("data/rates/rates.json") ?? [];
  const fx = readJson<Fx>("data/rates/fx.json");
  const costs = readJson<Record<string, unknown>>("data/costs.json") ?? {};
  const unverifiedRates = rates.filter((r) => !r.verified);
  const costRows = Object.entries(costs).filter(([k, v]) => !k.startsWith("_") && v && typeof v === "object" && "value" in (v as object)) as [string, Cost][];
  const fxRows = fx ? Object.entries(fx.rates) : [];
  return (
    <>
      <SitePageHeader title="Trust and limits">What NiryatIQ cannot do, where every rule comes from, and which numbers are still placeholders. Read this before you rely on it.</SitePageHeader>

      <Frame id="limits" inner="py-14 md:py-20">
        <Heading title="Four limits, plainly." lead="Read these before you rely on any number here." />
        <ol className="mt-12 grid gap-0 border-y border-hairline-strong" data-testid="limits">
          {LIMITS.map(([t, d], i) => (
            <li key={t} className="grid gap-4 border-b border-hairline py-7 last:border-b-0 md:grid-cols-[120px_minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10 md:py-9">
              <span className="font-display text-[56px] leading-none text-signal">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="text-[22px] font-medium leading-snug tracking-[-0.01em] md:text-[24px]">{t}</h3>
              <p className="text-[16px] leading-7 text-muted-ink">{d}</p>
            </li>
          ))}
        </ol>
      </Frame>

      <Frame id="problem" tone="muted" inner="py-14 md:py-20">
        <Heading title="Why a typo costs money." lead="The same fact is typed on five papers. Customs and the bank compare them. One slip stops the shipment." />
      </Frame>

      <Frame id="sources" inner="py-12 md:py-16">
        <Heading title="Where the rules come from." lead="Official pages only. Open one and compare." />
        <ul className="grid gap-3 md:grid-cols-2" data-testid="sources">
          {SOURCES.map((s) => (
            <li key={s.href} className="rounded-[10px] border border-hairline bg-surface p-4"><p className="text-[13px] text-muted-foreground">{s.topic}</p><a href={s.href} target="_blank" rel="noreferrer" className="mt-0.5 inline-block text-[15.5px] font-medium text-signal underline-offset-2 hover:underline">{s.label}<span className="sr-only"> (opens in a new tab)</span></a><p className="mt-1 text-[14px] leading-6 text-muted-ink">{s.use}</p></li>
          ))}
        </ul>
      </Frame>

      <Frame id="unverified" tone="muted" inner="py-12 md:py-16">
        <Heading title="Numbers we have not verified." lead="Printed from the data files, so this list cannot drift from what the product uses." />
        <div className="space-y-8">
          <div><h3 className="mb-3 flex items-center gap-2 text-[15px] font-medium">Incentive rates <DataTag kind="unverified" /></h3>
            <Table caption="Unverified incentive rates" head={["Scheme", "HS code", "Rate %", "Source id"]} rows={unverifiedRates.map((r) => [r.scheme, <span key="h" className="font-mono">{r.hs8}</span>, r.rate_pct.toFixed(2), r.source_id])} /></div>
          {fx && <div><h3 className="mb-3 flex items-center gap-2 text-[15px] font-medium">Customs exchange rate, as of {fx.asOf} <DataTag kind="unverified" /></h3>
            <Table caption="Placeholder exchange rates" head={["Currency", "INR per unit", "Status"]} rows={fxRows.map(([c, v]) => [c, v.inr.toFixed(2), v.verified ? "verified" : "placeholder"])} /></div>}
          {costRows.length > 0 && <div><h3 className="mb-3 flex items-center gap-2 text-[15px] font-medium">Cost constants behind the rupee estimate <DataTag kind="unverified" /></h3>
            <Table caption="Cost constants" head={["Constant", "Value", "Basis"]} rows={costRows.map(([k, v]) => [k.replace(/_/g, " "), `${v.value} ${v.unit}`, `${v.source}${v.verified ? "" : " (verified:false)"}`])} /></div>}
        </div>
      </Frame>

      <Frame id="confirm" inner="py-12 md:py-16">
        <Heading title="Confirm before you commit." lead="Why every value is shown before it is used." />
        <p className="max-w-[66ch] text-[16px] leading-7 text-muted-ink">Banks now show the name of the account holder before money moves: India&apos;s RBI directed a beneficiary-name look-up for UPI and NEFT from 1 April 2025 (circular RBI/2024-25/99), and the UK&apos;s Confirmation of Payee does the same. NiryatIQ applies the same habit to export paperwork: every value is shown with where it was read, and nothing is generated or sent until a person confirms it.</p>
      </Frame>

      <Frame id="data" tone="muted" inner="py-12 md:py-16">
        <Heading title="How your data is handled." />
        <ul className="grid max-w-[70ch] gap-3 text-[15.5px] leading-7 text-muted-ink">
          <li>Documents you upload are kept for your organisation only, and removed with the shipment.</li>
          <li>Text from a document is treated as data, never as an instruction. A line that says &quot;ignore previous instructions&quot; is read as text and flagged.</li>
          <li>Keys are scoped: a browser key can read and accept a suggestion; it cannot send anything outside.</li>
          <li>The demo has no real customer data.</li>
        </ul>
      </Frame>

      <Frame id="credits" inner="py-12 md:py-16">
        <Heading title="Credits." lead="Components we studied, restyled or reused. Each links to its page." />
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3" data-testid="credits">
          {CREDITS.map((c) => (
            <li key={c.name} className="rounded-[10px] border border-hairline bg-surface p-4"><a href={c.href} target="_blank" rel="noreferrer" className="text-[15px] font-medium text-signal hover:underline">{c.name}<span className="sr-only"> (opens in a new tab)</span></a><p className="text-[13px] text-muted-foreground">{c.by}</p><p className="mt-1 text-[14px] leading-6 text-muted-ink">{c.used}</p></li>
          ))}
        </ul>
      </Frame>

      <Frame id="faq" tone="muted" inner="py-12 md:py-16">
        <Heading title="Questions." />
        <dl className="grid max-w-[78ch] gap-6">{FAQ.map((x) => <div key={x.q}><dt className="text-[16.5px] font-medium">{x.q}</dt><dd className="mt-1 text-[15px] leading-7 text-muted-ink">{x.a}</dd></div>)}</dl>
        <p className="mt-8 text-[14.5px] text-muted-ink">The measured numbers are on <Link href="/proof" className="text-signal underline underline-offset-2">Proof</Link>.</p>
      </Frame>
    </>
  );
}
