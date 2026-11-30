import Link from "next/link";
import { ArrowRight, ArrowUpRight, FileCheck2, Landmark, Scale, ShieldCheck } from "lucide-react";
import { HeroVisual } from "@/components/landing/HeroVisual";
import { Faq } from "@/components/landing/Faq";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { NumberTicker } from "@/components/ui/number-ticker";
import { DotPattern } from "@/components/ui/dot-pattern";
import { hsLines, rules, sources } from "@/lib/data";

const ISSUERS = ["DGFT", "CBIC", "ICEGATE", "GSTN", "Ministry of Textiles", "AEPC", "EEPC India", "Dept. of Commerce", "GOV.UK", "European Commission"];

const CHANGES = [
  { date: "1 Jan 2026", title: "EU carbon border tax goes live", body: "EU buyers of steel and aluminium now pay for embedded emissions and ask suppliers for the data.", src: "Reg. (EU) 2023/956" },
  { date: "23 Feb 2026", title: "RoDTEP cut to 50%", body: "Rates outside HS Chapters 1–24 capped at half the notified rate overnight.", src: "Notif. 60/2025-26" },
  { date: "15 Jul 2026", title: "India–UK CETA in force", body: "UK duty removed on 99% of Indian goods, but only with valid proof of origin.", src: "ODI" },
  { date: "30 Sep 2026", title: "RoDTEP extended to 31 Dec", body: "The scheme now runs on three-to-six-month extensions. Plans keep moving.", src: "Notif. 41/2026-27" },
];

export default function Home() {
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <DotPattern className="text-hairline-strong [mask-image:radial-gradient(640px_circle_at_70%_40%,white,transparent)]" width={22} height={22} cr={1} />
        <div className="relative mx-auto grid w-full max-w-[1200px] items-center gap-10 px-5 pb-20 pt-12 md:grid-cols-[1.05fr_1fr] md:px-8 md:pb-28 md:pt-20">
          <div>
            <p className="text-[14px] text-muted-ink">
              For Indian exporters · <span className="text-ink">LogiTHON 3.0, problem statement 2</span>
            </p>
            <h1 className="mt-5 text-[40px] font-medium leading-[1.04] tracking-[-0.035em] text-balance md:text-[60px]">
              Every document, rule and rupee your shipment needs.
            </h1>
            <p className="mt-6 max-w-[52ch] text-[17px] leading-7 text-muted-ink">
              Say what you ship and where. NiryatIQ finds the 8-digit tariff code, then lists the documents, compliance checks and export incentives for that exact shipment, each tied to the official source.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/start"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-[10px] bg-brand px-6 text-[16px] font-medium text-brand-ink transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98]"
              >
                Check a shipment <ArrowRight className="size-[18px]" strokeWidth={1.75} aria-hidden />
              </Link>
              <Link
                href="/ship/demo-ramesh"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-[10px] px-5 text-[16px] text-ink transition-colors duration-150 hover:bg-surface-2"
              >
                See a sample pack
              </Link>
            </div>
            <dl className="mt-12 grid max-w-[460px] grid-cols-3 gap-6 border-t border-hairline pt-6">
              {[
                [String(rules.length), "compliance rules"],
                [String(hsLines.length), "tariff lines covered"],
                [String(sources.length), "official sources"],
              ].map(([n, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-mono text-[26px] font-medium tabular">{n}</dd>
                  <dd className="text-[13px] text-muted-ink">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* SOURCES STRIP */}
      <section aria-label="Where the rules come from" className="border-y border-hairline bg-surface/40">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-5 py-6 md:flex-row md:items-center md:gap-10 md:px-8">
          <p className="shrink-0 text-[13px] text-muted-ink">Rules are read from</p>
          <ul className="flex flex-wrap gap-x-8 gap-y-2 text-[15px] font-medium text-ink/80">
            {ISSUERS.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* WHY NOW */}
      <section className="mx-auto w-full max-w-[1200px] px-5 py-24 md:px-8 md:py-32">
        <div className="grid gap-12 md:grid-cols-[1fr_1.3fr]">
          <div>
            <h2 className="text-[32px] font-medium leading-[1.1] tracking-[-0.025em] md:text-[40px]">Half of India&apos;s goods exports come from small firms. The rulebook moves faster than they can read it.</h2>
            <div className="mt-10 grid grid-cols-2 gap-8">
              <Stat value={824.9} decimals={1} prefix="US$ " suffix=" bn" label="India's exports, FY 2024-25" src="Ministry of Commerce" />
              <Stat value={48.5} decimals={1} suffix="%" label="of merchandise exports are by MSMEs" src="KNN India, FY25" />
            </div>
          </div>
          <ol className="relative grid gap-0 border-l border-hairline-strong pl-8">
            {CHANGES.map((c) => (
              <li key={c.title} className="relative pb-9 last:pb-0">
                <span className="absolute -left-[37px] top-1.5 size-[9px] rounded-full border-2 border-brand bg-bg" aria-hidden />
                <p className="font-mono text-[13px] text-brand">{c.date}</p>
                <p className="mt-1 text-[19px] font-medium">{c.title}</p>
                <p className="mt-1 max-w-[52ch] text-[15px] leading-6 text-muted-ink">{c.body}</p>
                <p className="mt-2 font-mono text-[12px] text-muted-ink">{c.src}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="scroll-mt-20 border-t border-hairline bg-surface/30">
        <div className="mx-auto w-full max-w-[1200px] px-5 py-24 md:px-8 md:py-28">
          <h2 className="max-w-[20ch] text-[32px] font-medium leading-[1.1] tracking-[-0.025em] md:text-[40px]">From a sentence to a filing-ready checklist in three steps.</h2>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            <Step n={1} title="Describe the shipment" body="Product in plain words, destination, mode, FOB value and quantity. Hindi or English words both work.">
              <div className="rounded-[10px] border border-hairline-strong bg-bg px-3.5 py-3 text-[14px]">
                sooti t-shirt, knitted<span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-brand" />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[13px] text-muted-ink">
                <div className="rounded-[8px] border border-hairline px-3 py-2">United Kingdom</div>
                <div className="rounded-[8px] border border-hairline px-3 py-2 font-mono">₹12,00,000</div>
              </div>
            </Step>
            <Step n={2} title="Get the tariff code" body="The AI picks from real tariff lines only and shows why. If it isn't sure, it asks one question.">
              <p className="font-mono text-[28px] font-medium">6109.10.00</p>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-1.5 w-28 rounded-full bg-surface-2">
                  <div className="h-full w-[94%] rounded-full bg-good" />
                </div>
                <span className="text-[13px] text-muted-ink">94% sure</span>
              </div>
              <p className="mt-2 text-[13px] text-muted-ink">“Knitted” and “cotton” match heading 6109.</p>
            </Step>
            <Step n={3} title="Act on the pack" body="Tick documents as you collect them, see the money you can claim, and send the pack to your forwarder.">
              <ul className="grid gap-2 text-[13px]">
                {["Shipping bill", "GST LUT (RFD-11)", "Proof of origin, CETA"].map((t, i) => (
                  <li key={t} className="flex items-center gap-2.5">
                    <span className={`size-4 rounded-[4px] border ${i === 0 ? "border-good bg-good" : "border-hairline-strong"}`} />
                    <span className={i === 0 ? "text-muted-ink line-through" : ""}>{t}</span>
                  </li>
                ))}
              </ul>
            </Step>
          </div>
        </div>
      </section>

      {/* FEATURES BENTO */}
      <section id="features" className="mx-auto w-full max-w-[1200px] scroll-mt-20 px-5 py-24 md:px-8 md:py-32">
        <h2 className="max-w-[22ch] text-[32px] font-medium leading-[1.1] tracking-[-0.025em] md:text-[40px]">What a readiness pack tells you that a portal doesn&apos;t.</h2>
        <div className="mt-14 grid gap-4 md:grid-cols-6">
          <Bento className="md:col-span-4" title="The documents for this product and this market" body="Core papers every export needs, the ones your product triggers, and what the buyer's customs will ask for. Each with who issues it and when.">
            <div className="paper mt-6 rounded-[10px] border border-hairline-strong bg-surface p-4">
              {[
                ["Shipping bill", "Filed on ICEGATE · before goods leave the port", "REQUIRED", "text-stamp border-stamp"],
                ["RCMC from AEPC", "Needed to claim Foreign Trade Policy benefits", "REQUIRED", "text-stamp border-stamp"],
                ["Fibre-content labels", "UK textile labelling law", "BUYER", "text-stamp border-stamp"],
              ].map(([t, w, s, c]) => (
                <div key={t} className="flex items-start justify-between gap-4 border-b border-hairline py-3 last:border-b-0">
                  <div>
                    <p className="text-[15px] font-medium">{t}</p>
                    <p className="text-[13px] text-muted-ink">{w}</p>
                  </div>
                  <span className={`-rotate-3 rounded-[3px] border-[1.5px] px-1.5 py-px font-mono text-[10px] font-semibold tracking-[0.06em] ${c}`}>{s}</span>
                </div>
              ))}
            </div>
          </Bento>
          <Bento className="md:col-span-2" title="Money on the table" body="Incentives estimated on your FOB value, with the formula. Schemes that can't be combined are shown as not claimable.">
            <p className="mt-6 font-mono text-[40px] font-medium leading-none text-good tabular">
              ₹<NumberTicker value={97800} className="text-good" />
            </p>
            <ul className="mt-4 grid gap-1.5 font-mono text-[13px] text-muted-ink">
              <li className="flex justify-between"><span>RoSCTL</span><span>₹72,600</span></li>
              <li className="flex justify-between"><span>Drawback</span><span>₹25,200</span></li>
              <li className="flex justify-between"><span>RoDTEP</span><span>not claimable</span></li>
            </ul>
          </Bento>
          <Bento className="md:col-span-2" title="Risks before they cost you" body="Carbon tax, licences, restricted codes. Flagged at the top, with what to do.">
            <div className="mt-6 border-l-2 border-risk pl-3">
              <p className="text-[15px] font-medium">EU carbon border tax applies</p>
              <p className="text-[13px] text-muted-ink">Steel bolts to Germany · send emissions data</p>
            </div>
          </Bento>
          <Bento className="md:col-span-2" title="Trade-deal duty for your buyer" body="What your buyer pays with and without the agreement. A pricing argument you can use.">
            <div className="mt-6 flex items-end gap-4 font-mono">
              <div>
                <p className="text-[12px] text-muted-ink">Before CETA</p>
                <p className="text-[28px] text-muted-ink line-through decoration-1">12%</p>
              </div>
              <ArrowRight className="mb-3 size-5 text-muted-ink" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="text-[12px] text-muted-ink">Now</p>
                <p className="text-[28px] text-good">0%</p>
              </div>
            </div>
          </Bento>
          <Bento className="md:col-span-2" title="A source on every line" body="Tap any line to see the notification, schedule or law behind it.">
            <div className="mt-6 flex flex-wrap gap-2">
              {["FTP para 2.05", "RFD-11", "Notif. 41/2026-27", "SI 2012/1102", "Reg. (EU) 2023/956"].map((s) => (
                <span key={s} className="rounded-[6px] border border-hairline-strong px-2 py-1 font-mono text-[12px] text-muted-ink">
                  {s}
                </span>
              ))}
            </div>
          </Bento>
        </div>
      </section>

      {/* TRUST */}
      <section id="trust" className="scroll-mt-20 border-y border-hairline bg-surface/30">
        <div className="mx-auto grid w-full max-w-[1200px] gap-14 px-5 py-24 md:grid-cols-2 md:px-8 md:py-28">
          <div>
            <h2 className="text-[32px] font-medium leading-[1.1] tracking-[-0.025em] md:text-[40px]">The AI reads. The rules decide.</h2>
            <p className="mt-5 max-w-[50ch] text-[17px] leading-7 text-muted-ink">
              A wrong rate or a missing certificate costs real money, so the model is never allowed to make one up.
            </p>
            <ul className="mt-8 grid gap-5">
              {[
                [Scale, "Rules are data", "Documents, flags and rates come from versioned rule files, each pointing to its source."],
                [FileCheck2, "The AI chooses, it doesn't invent", "It can only pick tariff codes our search found, and must say why."],
                [ShieldCheck, "Protected inference", "Text is screened for prompt injection; live calls are rate-limited per visitor."],
                [Landmark, "Honest labels", "Any rate not yet checked against the official schedule is marked illustrative."],
              ].map(([Icon, t, b]) => {
                const I = Icon as typeof Scale;
                return (
                  <li key={t as string} className="flex gap-4">
                    <I className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={1.5} aria-hidden />
                    <div>
                      <p className="text-[16px] font-medium">{t as string}</p>
                      <p className="mt-0.5 text-[15px] leading-6 text-muted-ink">{b as string}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="flex items-center">
            <ol className="w-full">
              {[
                ["Your words", "“zinc-plated steel hex bolts M10, to Germany”", false],
                ["Tariff search", "Top tariff lines by keyword (BM25)", false],
                ["AI picks a code", "Only from those lines, with reasons", true],
                ["Rules engine", `${rules.length} rules evaluated on the facts`, false],
                ["Readiness pack", "Every line with its source", false],
              ].map(([t, b, hi], i, arr) => (
                <li key={t as string} className="relative">
                  <div className={`rounded-[12px] border px-5 py-4 ${hi ? "border-brand/50 bg-brand-soft" : "border-hairline-strong bg-surface"}`}>
                    <p className="text-[15px] font-medium">{t as string}</p>
                    <p className="text-[14px] text-muted-ink">{b as string}</p>
                  </div>
                  {i < arr.length - 1 && <div className="mx-auto h-5 w-px bg-hairline-strong" aria-hidden />}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* TRY */}
      <section className="mx-auto w-full max-w-[1200px] px-5 py-24 md:px-8 md:py-28">
        <h2 className="text-[32px] font-medium leading-[1.1] tracking-[-0.025em] md:text-[40px]">Open a real pack.</h2>
        <p className="mt-3 max-w-[56ch] text-[17px] leading-7 text-muted-ink">Two exporters we designed this around. Both packs are built live by the same engine you&apos;ll use.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Persona href="/ship/demo-ramesh" who="Ramesh" where="Knitwear unit, Tiruppur" goods="100% cotton knitted t-shirts" to="United Kingdom" fob="₹12,00,000" note="Zero UK duty under CETA if he sends proof of origin." />
          <Persona href="/ship/demo-priya" who="Priya" where="Fastener maker, Pune" goods="Zinc-plated steel hex bolts M10" to="Germany" fob="₹18,00,000" note="EU carbon border tax applies. Her buyer needs emissions data." />
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-hairline">
        <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-5 py-24 md:grid-cols-[1fr_1.6fr] md:px-8">
          <h2 className="text-[32px] font-medium leading-[1.1] tracking-[-0.025em] md:text-[40px]">Questions exporters ask first.</h2>
          <Faq />
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col items-start justify-between gap-6 px-5 py-20 md:flex-row md:items-center md:px-8">
          <div>
            <p className="text-[28px] font-medium tracking-[-0.02em] md:text-[34px]">Got a shipment going out this month?</p>
            <p className="mt-2 text-[16px] text-muted-ink">It takes under a minute. No sign-up.</p>
          </div>
          <Link
            href="/start"
            className="inline-flex h-12 items-center gap-2 rounded-[10px] bg-brand px-6 text-[16px] font-medium text-brand-ink transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98]"
          >
            Check a shipment <ArrowRight className="size-[18px]" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      </section>
      <LandingFooter />
    </>
  );
}

function Stat({ value, decimals, prefix, suffix, label, src }: { value: number; decimals: number; prefix?: string; suffix?: string; label: string; src: string }) {
  return (
    <div>
      <p className="font-mono text-[30px] font-medium tracking-[-0.02em] tabular md:text-[36px]">
        {prefix}
        <NumberTicker value={value} decimalPlaces={decimals} className="text-ink" />
        {suffix}
      </p>
      <p className="mt-1 text-[14px] leading-5">{label}</p>
      <p className="mt-1 font-mono text-[12px] text-muted-ink">{src}</p>
    </div>
  );
}

function Step({ n, title, body, children }: { n: number; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-[16px] border border-hairline bg-bg p-6">
      <span className="flex size-7 items-center justify-center rounded-full border border-hairline-strong font-mono text-[13px]">{n}</span>
      <p className="mt-5 text-[19px] font-medium">{title}</p>
      <p className="mt-1.5 text-[15px] leading-6 text-muted-ink">{body}</p>
      <div className="mt-6 rounded-[12px] border border-hairline bg-surface p-4">{children}</div>
    </div>
  );
}

function Bento({ className, title, body, children }: { className?: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className={`rounded-[16px] border border-hairline bg-surface p-6 ${className ?? ""}`}>
      <p className="text-[19px] font-medium">{title}</p>
      <p className="mt-1.5 max-w-[56ch] text-[15px] leading-6 text-muted-ink">{body}</p>
      {children}
    </div>
  );
}

function Persona({ href, who, where, goods, to, fob, note }: { href: string; who: string; where: string; goods: string; to: string; fob: string; note: string }) {
  return (
    <Link href={href} className="group rounded-[16px] border border-hairline bg-surface p-6 transition-colors duration-150 hover:border-hairline-strong">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[19px] font-medium">{who}</p>
          <p className="text-[14px] text-muted-ink">{where}</p>
        </div>
        <ArrowUpRight className="size-5 text-muted-ink transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" strokeWidth={1.5} aria-hidden />
      </div>
      <dl className="mt-5 grid grid-cols-[72px_1fr] gap-y-1.5 border-t border-dashed border-hairline-strong pt-4 text-[14px]">
        <dt className="text-muted-ink">Goods</dt>
        <dd>{goods}</dd>
        <dt className="text-muted-ink">To</dt>
        <dd>{to}</dd>
        <dt className="text-muted-ink">FOB</dt>
        <dd className="font-mono tabular">{fob}</dd>
      </dl>
      <p className="mt-4 text-[14px] text-brand">{note}</p>
    </Link>
  );
}
