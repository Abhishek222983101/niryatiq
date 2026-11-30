import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Layers, Scale } from "lucide-react";
import { LandingHero } from "@/components/landing/LandingHero";
import { Eyebrow, Frame } from "@/components/landing/Frame";
import { SourceMarquee } from "@/components/landing/SourceMarquee";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { FinalCta } from "@/components/landing/FinalCta";
import { HowTo } from "@/components/landing/HowTo";

const EXPLORE = [
  { href: "/product", icon: Layers, title: "What's in a pack", text: "Documents, carbon-tax flags, ₹ incentives and trade-deal duty for your exact shipment." },
  { href: "/trust", icon: Scale, title: "Why you can trust it", text: "The AI picks a tariff code. A rules engine, not the AI, decides everything else." },
  { href: "/pricing", icon: BadgeCheck, title: "Pricing", text: "Free for your first shipments. Pro for monthly exporters. API for brokers and ERPs." },
];

export default function Home() {
  return (
    <>
      <LandingHero />
      <SourceMarquee />

      <Frame id="how" inner="py-16 md:py-24">
        <HowItWorks />
      </Frame>

      <Frame tone="muted" inner="py-16 md:py-24">
        <HowTo
          title="Try it in 60 seconds."
          intro="No sign-up. Three clicks show you everything the product does."
          steps={[
            { title: "Open a finished pack", do: "Open Ramesh's pack: cotton t-shirts from Tiruppur to the UK.", see: "rows stamping in one by one, ₹97,800 to claim, UK duty 12% → 0%.", href: "/ship/demo-ramesh", cta: "Open Ramesh's pack" },
            { title: "Check a source", do: "Click any grey chip on a row, such as RFD-11, then Open source.", see: "the official page that rule comes from.", href: "/sources", cta: "See all sources" },
            { title: "Check the paperwork", do: "Open the document check and press Use demo files (the faulty set).", see: "3 mismatches found between invoice and packing list.", href: "/documents?ship=demo-ramesh", cta: "Open document check" },
          ]}
        />
      </Frame>

      <Frame inner="py-16 md:py-24">
        <Eyebrow>Explore</Eyebrow>
        <h2 className="font-display max-w-[20ch] text-[42px] leading-[0.98] md:text-[60px]">Everything behind that pack.</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {EXPLORE.map(({ href, icon: Icon, title, text }) => (
            <Link key={href} href={href} className="group flex flex-col rounded-md border border-hairline bg-surface p-6 transition-colors hover:border-hairline-strong">
              <span className="flex size-10 items-center justify-center rounded-[5px] border border-hairline bg-background">
                <Icon className="size-[18px]" strokeWidth={1.6} />
              </span>
              <p className="mt-5 text-[18px] font-medium">{title}</p>
              <p className="mt-1.5 flex-1 text-[14px] leading-6 text-muted-foreground">{text}</p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-[14px]">
                Read more <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={1.75} />
              </span>
            </Link>
          ))}
        </div>
      </Frame>

      <Frame tone="muted" inner="py-16 md:py-24">
        <Eyebrow>Try it</Eyebrow>
        <h2 className="font-display text-[42px] leading-[0.98] md:text-[60px]">Open a real pack.</h2>
        <p className="mt-4 max-w-[52ch] text-[16px] leading-7 text-muted-foreground">Two exporters we designed this around. Both packs are built live by the same engine you&apos;ll use.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Persona href="/ship/demo-ramesh" img="/shots/pack.png" who="Ramesh" where="Knitwear unit, Tiruppur" goods="100% cotton knitted t-shirts → United Kingdom" note="₹97,800 in incentives · 12% → 0% UK duty under CETA" />
          <Persona href="/ship/demo-priya" img="/shots/pack-priya.png" who="Priya" where="Fastener maker, Pune" goods="Zinc-plated steel hex bolts → Germany" note="EU carbon border tax applies · emissions data needed" risk />
        </div>
      </Frame>

      <Frame inner="py-16 md:py-20">
        <FinalCta />
      </Frame>
    </>
  );
}

function Persona({ href, img, who, where, goods, note, risk }: { href: string; img: string; who: string; where: string; goods: string; note: string; risk?: boolean }) {
  return (
    <Link href={href} className="group overflow-hidden rounded-md border border-hairline bg-surface transition-colors hover:border-hairline-strong">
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
