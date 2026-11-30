import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow, Frame } from "@/components/landing/Frame";
import { PageHero } from "@/components/landing/PageHero";
import { TrustBeam } from "@/components/landing/TrustBeam";
import { Faq } from "@/components/landing/Faq";
import { FinalCta } from "@/components/landing/FinalCta";

export const metadata: Metadata = { title: "Trust — NiryatIQ", description: "How NiryatIQ keeps the AI honest: rules are data, the model only chooses from real tariff lines, every line is cited." };

export default function TrustPage() {
  return (
    <>
      <PageHero eyebrow="Trust" title="The AI reads. The rules decide.">
        A wrong rate or a missing certificate costs real money, so the model is never allowed to make one up.
      </PageHero>
      <Frame>
        <TrustBeam heading={false} />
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
    </>
  );
}
