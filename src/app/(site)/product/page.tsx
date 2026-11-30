import type { Metadata } from "next";
import { Frame } from "@/components/landing/Frame";
import { PageHero } from "@/components/landing/PageHero";
import { WhatYouGet } from "@/components/landing/WhatYouGet";
import { RulebookChangelog } from "@/components/landing/RulebookChangelog";
import { FinalCta } from "@/components/landing/FinalCta";

export const metadata: Metadata = { title: "Product — NiryatIQ", description: "What a NiryatIQ readiness pack contains: documents, flags, incentives and trade-deal duty, each with its source." };

export default function ProductPage() {
  return (
    <>
      <PageHero eyebrow="Product" title="One pack for everything a shipment needs.">
        Documents, carbon-tax and licence flags, ₹ incentives and trade-deal duty for your exact product and market, each line stamped with the official source.
      </PageHero>
      <Frame inner="px-3 py-14 md:px-6 md:py-20">
        <WhatYouGet />
      </Frame>
      <Frame grid tone="muted">
        <RulebookChangelog />
      </Frame>
      <Frame inner="py-16 md:py-20">
        <FinalCta />
      </Frame>
    </>
  );
}
