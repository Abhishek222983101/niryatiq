import type { Metadata } from "next";
import { Frame } from "@/components/landing/Frame";
import { PageHero } from "@/components/landing/PageHero";
import { Pricing } from "@/components/landing/Pricing";
import { FinalCta } from "@/components/landing/FinalCta";
import { HowTo } from "@/components/landing/HowTo";
import { Check, Minus } from "lucide-react";

export const metadata: Metadata = { title: "Pricing — NiryatIQ", description: "Free for first shipments. Pro for monthly exporters. Broker and API plans for customs brokers, forwarders and ERPs." };

const ROWS: [string, boolean | string, boolean | string, boolean | string][] = [
  ["Readiness packs", "3 a month", "Unlimited", "Unlimited"],
  ["Tariff code with reasons", true, true, true],
  ["Documents, flags, incentives", true, true, true],
  ["Invoice and packing-list check", false, true, true],
  ["Ask-the-rules assistant", false, true, true],
  ["Alerts when a rule you use changes", false, true, true],
  ["Pack export for forwarders", false, true, true],
  ["Team seats and client workspaces", false, false, true],
  ["Readiness Pack API", false, false, true],
];

function Cell({ v }: { v: boolean | string }) {
  if (typeof v === "string") return <span className="text-[14px]">{v}</span>;
  return v ? <Check className="mx-auto size-4 text-[var(--good)]" strokeWidth={2} aria-label="Included" /> : <Minus className="mx-auto size-4 text-muted-foreground" aria-label="Not included" />;
}

export default function PricingPage() {
  return (
    <>
      <PageHero eyebrow="Pricing" title="Free for your first shipments.">
        Proposed launch plans, in rupees before GST. Start free, upgrade when you ship every month.
      </PageHero>
      <Frame grid>
        <Pricing heading={false} />
      </Frame>
      <Frame inner="py-14 md:py-20" tone="muted">
        <HowTo
          eyebrow="How plans work"
          title="Start free, pay when you ship monthly."
          steps={[
            { title: "Start on Starter", do: "Check a shipment. No sign-up, no card.", see: "a full readiness pack for your product and market.", href: "/start", cta: "Check a shipment" },
            { title: "Hit the free limit", do: "Starter includes 3 packs a month. Most small exporters stay inside it.", see: "a prompt to move to Pro only when you need unlimited packs." },
            { title: "Brokers and ERPs", do: "Customs brokers and forwarders get seats, client workspaces and the pack API.", see: "the same engine behind your own screens. Talk to us.", href: "/trust", cta: "How the engine works" },
          ]}
        />
      </Frame>
      <Frame>
        <h2 className="font-display text-[32px] leading-[1.05] md:text-[40px]">Compare plans</h2>
        <div tabIndex={0} role="region" aria-label="Plan comparison table" className="mt-8 overflow-x-auto rounded-md border border-hairline bg-surface">
          <table className="w-full min-w-[560px] text-left">
            <thead className="border-b border-hairline text-[13px] text-muted-foreground">
              <tr>
                <th className="px-5 py-3.5 font-medium">Feature</th>
                {["Starter", "Pro", "Broker & API"].map((h) => (
                  <th key={h} className="px-5 py-3.5 text-center font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-[14px]">
              {ROWS.map(([f, a, b, c]) => (
                <tr key={f}>
                  <th scope="row" className="px-5 py-3.5 font-normal">{f}</th>
                  <td className="px-5 py-3.5 text-center"><Cell v={a} /></td>
                  <td className="px-5 py-3.5 text-center"><Cell v={b} /></td>
                  <td className="px-5 py-3.5 text-center"><Cell v={c} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Frame>
      <Frame inner="py-16 md:py-20">
        <FinalCta />
      </Frame>
    </>
  );
}
