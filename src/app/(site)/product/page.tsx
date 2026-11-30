import type { Metadata } from "next";
import { Frame } from "@/components/landing/Frame";
import { PageHero } from "@/components/landing/PageHero";
import { WhatYouGet } from "@/components/landing/WhatYouGet";
import { RulebookChangelog } from "@/components/landing/RulebookChangelog";
import { FinalCta } from "@/components/landing/FinalCta";
import { HowTo } from "@/components/landing/HowTo";
import { DocCheckSection, IncentiveSection } from "@/components/landing/ProductDiagrams";
import { buildPack } from "@/lib/engine/engine";
import { personas } from "@/lib/data";

export const metadata: Metadata = { title: "Product — NiryatIQ", description: "What a NiryatIQ readiness pack contains: documents, flags, incentives and trade-deal duty, each with its source." };

export default function ProductPage() {
  const r = personas.ramesh;
  const pack = buildPack({ product: r.product, destination: r.destination, mode: "sea", fob_inr: r.fob_inr, qty: r.qty, unit: r.unit, msme: r.msme, hs8: "61091000" });
  const rows = pack.incentives.map((i) => ({ scheme: i.scheme, name: i.name, amount: i.amount_inr, eligible: i.eligible, formula: i.formula, why: i.excluded_by ? `Not claimable together with ${i.excluded_by}` : undefined }));
  return (
    <>
      <PageHero eyebrow="Product" title="One pack for everything a shipment needs.">
        Documents, carbon-tax and licence flags, ₹ incentives and trade-deal duty for your exact product and market, each line stamped with the official source.
      </PageHero>
      <Frame inner="py-14 md:py-20">
        <HowTo
          eyebrow="How to read a pack"
          title="Four things to look at in a pack."
          steps={[
            { title: "The red or amber flags first", do: "Open Priya's pack (steel bolts to Germany). The top row is a flag.", see: "“EU carbon border tax applies”, with what to send your buyer.", href: "/ship/demo-priya", cta: "Open Priya's pack" },
            { title: "Documents you tick off", do: "Tick Commercial invoice and Packing list on any pack.", see: "the readiness score rising. Reload: your ticks are still there.", href: "/ship/demo-ramesh", cta: "Open Ramesh's pack" },
            { title: "Money and duty", do: "Look at the Incentives section and the trade-agreement row.", see: "₹ amounts with the formula, RoDTEP “not claimable”, UK duty 12% → 0%.", href: "/ship/demo-ramesh", cta: "See incentives" },
          ]}
        />
      </Frame>
      <Frame inner="py-16 md:py-24">
        <IncentiveSection rows={rows} fob={r.fob_inr} buyerSaving={pack.fta?.buyer_saving_inr ?? 0} dutyFrom={pack.fta?.mfn_pct ?? 0} dutyTo={pack.fta?.pref_pct ?? 0} />
      </Frame>
      <Frame tone="muted" inner="py-16 md:py-24">
        <DocCheckSection />
      </Frame>
      <Frame inner="px-3 py-14 md:px-6 md:py-20">
        <WhatYouGet />
      </Frame>
      <Frame grid>
        <RulebookChangelog />
      </Frame>
      <Frame inner="py-16 md:py-20">
        <FinalCta />
      </Frame>
    </>
  );
}
