import type { Metadata } from "next";
import { Frame } from "@/components/landing/Frame";
import { LandingHero } from "@/components/landing/LandingHero";
import { SourceMarquee } from "@/components/landing/SourceMarquee";
import { ProblemStack } from "@/components/landing/ProblemStack";
import { HowStory } from "@/components/landing/HowStory";
import { ConfirmSection } from "@/components/landing/ConfirmSection";
import { SitsBeam } from "@/components/landing/SitsBeam";
import { ProofStrip } from "@/components/landing/ProofStrip";
import { ModelSection } from "@/components/landing/ModelSection";
import { DevSection } from "@/components/landing/DevSection";
import { JudgePath } from "@/components/landing/JudgePath";
import { Faq } from "@/components/landing/Faq";
import { FinalCta } from "@/components/landing/FinalCta";
import { loadReports, proofStats } from "@/lib/ui/reports";

export const metadata: Metadata = {
  title: "NiryatIQ: every shipment has one truth",
  description: "Document understanding for exporters, inside XportPRO through an API. It reads every paper of a shipment, finds where they disagree, suggests the fix, and writes the pack from one verified record.",
};

/** The landing page: 12 sections, one question each (problem → how → confirm → where → proof → try it). Every number comes from a report file (FR-45). */
export default function Home() {
  const reports = loadReports();
  const stats = proofStats(reports);
  return (
    <>
      <section id="hero" data-live suppressHydrationWarning data-testid="section-hero"><LandingHero /></section>
      <SourceMarquee />
      <Frame id="problem" tone="muted" inner="sec-pad"><ProblemStack /></Frame>
      <Frame id="how" inner="sec-pad"><HowStory /></Frame>
      <Frame id="confirm" tone="muted" inner="sec-pad"><ConfirmSection /></Frame>
      <Frame id="sits" inner="sec-pad"><SitsBeam /></Frame>
      <Frame id="proof" tone="muted" inner="sec-pad"><ProofStrip stats={stats} coverage={reports.coverage.status === "final" && "totals" in reports.coverage ? reports.coverage.totals : null} /></Frame>
      <Frame id="model" inner="sec-pad"><ModelSection hs={reports.hs} /></Frame>
      <Frame id="developers" tone="muted" inner="sec-pad"><DevSection /></Frame>
      <Frame id="judge" inner="sec-pad"><JudgePath /></Frame>
      <Frame id="faq" tone="muted" inner="sec-pad"><Faq /></Frame>
      <Frame id="cta" inner="py-16 md:py-24"><FinalCta /></Frame>
    </>
  );
}
