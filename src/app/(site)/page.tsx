import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Layers, Scale } from "lucide-react";
import { LandingHero } from "@/components/landing/LandingHero";
import { Eyebrow, Frame } from "@/components/landing/Frame";
import { SourceMarquee } from "@/components/landing/SourceMarquee";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { FinalCta } from "@/components/landing/FinalCta";
import { HowTo } from "@/components/landing/HowTo";
import { PackPreview } from "@/components/landing/PackPreview";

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
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          <PackPreview who="ramesh" />
          <PackPreview who="priya" />
        </div>
      </Frame>

      <Frame inner="py-16 md:py-20">
        <FinalCta />
      </Frame>
    </>
  );
}
