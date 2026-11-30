"use client";

import {
  BadgeIndianRupee,
  Briefcase,
  Building2,
  FileText,
  Globe2,
  Hash,
  IdCard,
  Landmark,
  Package,
  Ship,
  TriangleAlert,
  Type,
} from "lucide-react";
import Link from "next/link";
import RevopsPipelineHero, { type PartnerLogo, type PipelineNode, type QueryPreset } from "./pipeline-hero";

const ic = "size-[18px] text-foreground";
const sw = 1.6;

/* Node ids are fixed by the hero's path layout; names and icons are ours. */
const SOURCES: PipelineNode[] = [
  { id: "salesforce", name: "Product description", role: "source", status: "Plain words, Hindi or English", category: "Input", icon: <Type className={ic} strokeWidth={sw} /> },
  { id: "intercom", name: "Exporter profile", role: "source", status: "IEC, GSTIN, MSME", category: "Input", icon: <IdCard className={ic} strokeWidth={sw} /> },
  { id: "segment", name: "Destination and mode", role: "source", status: "Country, sea or air", category: "Input", icon: <Globe2 className={ic} strokeWidth={sw} /> },
  { id: "mailchimp", name: "Commercial invoice", role: "source", status: "PDF or photo", category: "Document", icon: <FileText className={ic} strokeWidth={sw} /> },
  { id: "snowflake", name: "Packing list", role: "source", status: "PDF or photo", category: "Document", icon: <Package className={ic} strokeWidth={sw} /> },
];

const DESTS: PipelineNode[] = [
  { id: "slack", name: "ICEGATE shipping bill", role: "destination", status: "Claims ticked", category: "Customs", icon: <Ship className={ic} strokeWidth={sw} /> },
  { id: "linkedin", name: "DGFT schemes", role: "destination", status: "RoDTEP, RoSCTL, EPM", category: "Incentives", icon: <Landmark className={ic} strokeWidth={sw} /> },
  { id: "hubspot", name: "Customs broker", role: "destination", status: "Pack handed over", category: "Filing", icon: <Briefcase className={ic} strokeWidth={sw} /> },
  { id: "salesforce-dest", name: "Your buyer", role: "destination", status: "Proof of origin, EORI", category: "Destination", icon: <Building2 className={ic} strokeWidth={sw} /> },
];

const dot = (tone: "ok" | "risk" | "code" | "money") => {
  const map = {
    ok: <span className="size-2 rounded-full bg-[var(--good)]" />,
    risk: <TriangleAlert className="size-3.5 text-[var(--risk)]" strokeWidth={2} />,
    code: <Hash className="size-3.5 text-foreground" strokeWidth={2} />,
    money: <BadgeIndianRupee className="size-3.5 text-[var(--good)]" strokeWidth={2} />,
  };
  return <span className="flex size-4 items-center justify-center">{map[tone]}</span>;
};

const PRESETS: QueryPreset[] = [
  {
    id: "tshirts-uk",
    label: "Cotton t-shirts to the UK",
    segments: [
      { text: "What do " },
      { text: "cotton t-shirts", bold: true },
      { text: " need for " },
      { text: "the UK", bold: true },
      { text: "?" },
    ],
    activeSourceIds: ["salesforce", "intercom", "segment"],
    activeDestinationIds: ["slack", "linkedin", "salesforce-dest"],
    contacts: [
      { id: "c1", name: "6109.10.00", company: "", lastSeen: "", avatar: dot("code") },
      { id: "c2", name: "Shipping bill", company: "", lastSeen: "", avatar: dot("ok") },
      { id: "c3", name: "RCMC from AEPC", company: "", lastSeen: "", avatar: dot("ok") },
      { id: "c4", name: "Proof of origin, CETA", company: "", lastSeen: "", avatar: dot("ok") },
      { id: "c5", name: "₹97,800 to claim", company: "", lastSeen: "", avatar: dot("money") },
      { id: "c6", name: "RoDTEP not claimable", company: "", lastSeen: "", avatar: dot("ok"), dimmed: true },
    ],
  },
  {
    id: "bolts-de",
    label: "Steel bolts to Germany",
    segments: [
      { text: "Are " },
      { text: "steel bolts", bold: true },
      { text: " ready for " },
      { text: "Germany", bold: true },
      { text: "?" },
    ],
    activeSourceIds: ["salesforce", "segment", "intercom"],
    activeDestinationIds: ["slack", "linkedin", "hubspot", "salesforce-dest"],
    contacts: [
      { id: "d1", name: "7318.15.00", company: "", lastSeen: "", avatar: dot("code") },
      { id: "d2", name: "EU carbon tax applies", company: "", lastSeen: "", avatar: dot("risk") },
      { id: "d3", name: "Emissions data for buyer", company: "", lastSeen: "", avatar: dot("ok") },
      { id: "d4", name: "RCMC from EEPC", company: "", lastSeen: "", avatar: dot("ok") },
      { id: "d5", name: "₹41,400 to claim", company: "", lastSeen: "", avatar: dot("money") },
    ],
  },
  {
    id: "money",
    label: "What can I claim?",
    segments: [
      { text: "How much can I claim on " },
      { text: "₹12 lakh of t-shirts", bold: true },
      { text: "?" },
    ],
    activeSourceIds: ["salesforce", "intercom"],
    activeDestinationIds: ["slack", "linkedin"],
    contacts: [
      { id: "m1", name: "RoSCTL ₹72,600", company: "", lastSeen: "", avatar: dot("money") },
      { id: "m2", name: "Drawback ₹25,200", company: "", lastSeen: "", avatar: dot("money") },
      { id: "m3", name: "UK duty 12% → 0%", company: "", lastSeen: "", avatar: dot("ok") },
      { id: "m4", name: "RoDTEP excluded", company: "", lastSeen: "", avatar: dot("ok"), dimmed: true },
    ],
  },
];

const ISSUERS = ["DGFT", "CBIC", "ICEGATE", "GSTN", "Ministry of Textiles", "EEPC India", "GOV.UK", "European Commission"];
const PARTNERS: PartnerLogo[] = ISSUERS.map((n) => ({
  id: n,
  name: n,
  logo: <span className="text-[15px] font-semibold tracking-[-0.01em]">{n}</span>,
}));

export function LandingHero() {
  return (
    <RevopsPipelineHero
      showNavbar={false}
      eyebrow={
        <Link
          href="/sources"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[12px] text-muted-foreground shadow-xs transition-colors hover:text-foreground"
        >
          <span className="size-1.5 rounded-full bg-[var(--good)]" /> Rules updated 30 Nov 2026 · RoDTEP extended to 31 Dec
        </Link>
      }
      headline="Every document, rule and rupee your shipment needs."
      subtitle="Describe what you ship and where. NiryatIQ finds the tariff code, then lists the documents, compliance checks and export incentives for that exact shipment, each with its official source."
      ctaLabel="Check a shipment"
      ctaHref="/start"
      secondaryCtaLabel="See a sample pack"
      secondaryCtaHref="/ship/demo-ramesh"
      connectLabel="Classify"
      syncLabel="Hand off"
      sources={SOURCES}
      destinations={DESTS}
      presets={PRESETS}
      defaultPresetId="tshirts-uk"
      showPartnerStrip={false}
      backedByLabel="Rules are read from"
      partners={PARTNERS}
      animatePulses
    />
  );
}
