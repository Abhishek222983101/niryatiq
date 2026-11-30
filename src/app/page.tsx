import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LandingHero } from "@/components/landing/LandingHero";
import { SiteHeader } from "@/components/site/SiteHeader";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { Faq } from "@/components/landing/Faq";
import { Eyebrow, Frame } from "@/components/landing/Frame";
import { SourceMarquee } from "@/components/landing/SourceMarquee";
import { RulebookChangelog } from "@/components/landing/RulebookChangelog";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { WhatYouGet } from "@/components/landing/WhatYouGet";
import { TrustBeam } from "@/components/landing/TrustBeam";
import { Pricing } from "@/components/landing/Pricing";
import { FinalCta } from "@/components/landing/FinalCta";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <LandingHero />
        <SourceMarquee />

        <Frame grid>
          <RulebookChangelog />
        </Frame>

        <Frame id="how" tone="muted">
          <HowItWorks />
        </Frame>

        <Frame id="features" inner="px-3 py-16 md:px-6 md:py-20">
          <WhatYouGet />
        </Frame>

        <Frame id="trust" tone="muted">
          <TrustBeam />
        </Frame>

        <Frame>
          <Eyebrow>Try it</Eyebrow>
          <h2 className="font-display text-[36px] leading-[1.05] md:text-[48px]">Open a real pack.</h2>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-7 text-muted-foreground">Two exporters we designed this around. Both packs are built live by the same engine you&apos;ll use.</p>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <Persona href="/ship/demo-ramesh" img="/shots/pack.png" who="Ramesh" where="Knitwear unit, Tiruppur" goods="100% cotton knitted t-shirts → United Kingdom" note="₹97,800 in incentives · 12% → 0% UK duty under CETA" />
            <Persona href="/ship/demo-priya" img="/shots/pack-priya.png" who="Priya" where="Fastener maker, Pune" goods="Zinc-plated steel hex bolts → Germany" note="EU carbon border tax applies · emissions data needed" risk />
          </div>
        </Frame>

        <Frame id="pricing" grid>
          <Pricing />
        </Frame>

        <Frame id="faq" tone="muted">
          <div className="grid gap-10 md:grid-cols-[1fr_1.5fr]">
            <div>
              <Eyebrow>Questions</Eyebrow>
              <h2 className="font-display text-[36px] leading-[1.05] md:text-[48px]">What exporters ask first.</h2>
              <p className="mt-4 max-w-[36ch] text-[15px] leading-7 text-muted-foreground">
                Something else? Every rule we use is listed on the{" "}
                <Link href="/sources" className="text-foreground underline underline-offset-4">
                  sources page
                </Link>
                .
              </p>
            </div>
            <Faq />
          </div>
        </Frame>

        <Frame inner="py-16 md:py-20">
          <FinalCta />
        </Frame>
      </main>
      <LandingFooter />
    </>
  );
}

function Persona({ href, img, who, where, goods, note, risk }: { href: string; img: string; who: string; where: string; goods: string; note: string; risk?: boolean }) {
  return (
    <Link href={href} className="group overflow-hidden rounded-2xl border border-hairline bg-surface transition-colors hover:border-hairline-strong">
      <div className="relative h-56 overflow-hidden border-b border-hairline bg-surface-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img} alt={`${who}'s readiness pack`} className="absolute left-1/2 top-4 w-[118%] max-w-none -translate-x-1/2 rounded-lg border border-hairline shadow-[0_12px_30px_-12px_rgb(0_0_0/0.25)] transition-transform duration-500 group-hover:-translate-y-2" />
      </div>
      <div className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[18px] font-medium">{who}</p>
            <p className="text-[14px] text-muted-foreground">{where}</p>
          </div>
          <ArrowUpRight className="size-5 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" strokeWidth={1.5} />
        </div>
        <p className="mt-4 text-[14px]">{goods}</p>
        <p className={`mt-1 text-[14px] ${risk ? "text-[var(--risk)]" : "text-[var(--good)]"}`}>{note}</p>
      </div>
    </Link>
  );
}
