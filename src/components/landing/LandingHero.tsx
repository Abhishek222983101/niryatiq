"use client";

import { Archive, Briefcase, Camera, FileSpreadsheet, FileText, Landmark, Mail, Package, Phone, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useRef } from "react";
import { useInView } from "./stepper";
import { DotGrid } from "@/components/ui/DotGrid";
import { btn } from "@/components/kit/btn";
import { cn } from "@/lib/utils";
import RevopsPipelineHero, { type PipelineNode, type QueryContact, type QueryPreset } from "./pipeline-hero";
import { nq } from "@/lib/ui/api";
import { useLive } from "@/lib/ui/live";
import { deadlineName } from "@/lib/ui/deadlines";
import { setClockOffsetMin } from "@/lib/ui/format";
import { inr, until } from "@/lib/ui/format";

const ic = "size-[18px] text-foreground";
const sw = 1.6;

/* Node ids are fixed by the hero's path layout (LANDING-SPEC §3 row 1); names and icons are ours. */
const SOURCES: PipelineNode[] = [
  { id: "salesforce", name: "Buyer email", role: "source", status: "PO in the body", category: "Email", icon: <Mail className={ic} strokeWidth={sw} /> },
  { id: "intercom", name: "Invoice", role: "source", status: "PDF", category: "Document", icon: <FileText className={ic} strokeWidth={sw} /> },
  { id: "segment", name: "Packing list", role: "source", status: "Excel", category: "Document", icon: <FileSpreadsheet className={ic} strokeWidth={sw} /> },
  { id: "mailchimp", name: "Supplier bill", role: "source", status: "Phone photo", category: "Photo", icon: <Camera className={ic} strokeWidth={sw} /> },
  { id: "snowflake", name: "Letter of credit", role: "source", status: "MT700", category: "Bank", icon: <Landmark className={ic} strokeWidth={sw} /> },
];
const DESTS: PipelineNode[] = [
  { id: "slack", name: "Pack", role: "destination", status: "CI, PL, SI and more", category: "Generated", icon: <Package className={ic} strokeWidth={sw} /> },
  { id: "linkedin", name: "CHA", role: "destination", status: "Exchange package", category: "Handoff", icon: <Briefcase className={ic} strokeWidth={sw} /> },
  { id: "hubspot", name: "Owner", role: "destination", status: "Phone approval", category: "Approval", icon: <Phone className={ic} strokeWidth={sw} /> },
  { id: "salesforce-dest", name: "Repository", role: "destination", status: "Search and Ask", category: "History", icon: <Archive className={ic} strokeWidth={sw} /> },
];

const dot = (tone: "ok" | "risk" | "info") => (
  <span className="flex size-4 items-center justify-center">
    {tone === "risk" ? <TriangleAlert className="size-3.5 text-[var(--risk)]" strokeWidth={2} /> : <span className={tone === "ok" ? "size-2 rounded-full bg-[var(--good)]" : "size-2 rounded-full bg-[var(--signal)]"} />}
  </span>
);
const row = (id: string, name: string, tone: "ok" | "risk" | "info", dimmed = false): QueryContact => ({ id, name, company: "", lastSeen: "", avatar: dot(tone), dimmed });
const cut = (s: string, n = 54) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The hero answers its three prompts from the live API, never from typed copy. Where an endpoint is not connected yet, the row says so. */
export function LandingHero() {
  const heroRef = useRef<HTMLDivElement>(null);
  const heroInView = useInView(heroRef, 0.05);
  const session = useLive("hero-session", () => nq.session.get(), 60000);
  setClockOffsetMin(session.data?.demo.clockOffsetMin ?? 0); // before any countdown below is computed
  const ship = useLive("hero-ship", () => nq.shipments.get("SHP-118"), 30000);
  const ask = useLive("hero-ask", () => nq.ask("What did we ship to Japan last year?"), 60000);
  const r = ship.data?.readiness;

  const ready: QueryContact[] = r
    ? [
        row("r1", r.verdict === "go" ? "Go: nothing blocks it" : r.verdict === "no_go" ? `No-Go: ${r.blockers.length} ${r.blockers.length === 1 ? "blocker" : "blockers"}` : "Checking the papers", r.verdict === "go" ? "ok" : "risk"),
        ...(r.inrAtRisk ? [row("r2", `${inr(r.inrAtRisk)} at risk${r.inrVerified ? "" : " (verified:false)"}`, "info")] : []),
        ...(r.nextDeadline ? [row("r3", `${deadlineName(r.nextDeadline.code)} in ${until(r.nextDeadline.dueAt)?.text ?? "?"}`, "info")] : []),
        row("r4", "Open the live desk to fix it", "ok", true),
      ]
    : [row("r0", ship.error ? "The live desk is not reachable right now" : "Reading SHP-118…", "info", true)];
  const blocking: QueryContact[] = r
    ? r.blockers.length ? r.blockers.slice(0, 6).map((b, i) => row(`b${i}`, `${b.ruleId}: ${cut(b.message)}`, "risk")) : [row("b0", "Nothing is blocking it", "ok")]
    : [row("b00", "Reading SHP-118…", "info", true)];
  const japan: QueryContact[] = ask.data && !ask.data.clarify && ask.data.answer
    ? [row("j0", cut(ask.data.answer, 70), "ok"), ...ask.data.rows.slice(0, 4).map((x, i) => row(`j${i + 1}`, cut(Object.values(x).filter(Boolean).slice(0, 3).join(" · ")), "info"))]
    : [row("j00", ask.error ? "Ask is not connected on this deploy yet" : "Asking the repository…", "info", true)];

  const PRESETS: QueryPreset[] = [
    { id: "ready", label: "Is SHP-118 ready?", segments: [{ text: "Is " }, { text: "SHP-118", bold: true }, { text: " ready to go?" }], activeSourceIds: ["salesforce", "intercom", "segment", "snowflake"], activeDestinationIds: ["slack", "hubspot"], contacts: ready },
    { id: "blocking", label: "What is blocking it?", segments: [{ text: "What is " }, { text: "blocking", bold: true }, { text: " SHP-118?" }], activeSourceIds: ["intercom", "segment", "mailchimp"], activeDestinationIds: ["linkedin", "hubspot"], contacts: blocking },
    { id: "japan", label: "What did we ship to Japan?", segments: [{ text: "What did we ship to " }, { text: "Japan", bold: true }, { text: " last year?" }], activeSourceIds: ["salesforce", "intercom"], activeDestinationIds: ["salesforce-dest"], contacts: japan },
  ];

  return (
    <div className="relative" ref={heroRef}>
      <div className="relative overflow-hidden">
        <DotGrid className="text-ink/[0.10]" size={22} />
        <div className="relative z-10 mx-auto max-w-4xl px-4 pb-2 pt-14 text-center sm:px-6 md:pt-20">
          <h1 className="font-display mx-auto max-w-3xl text-[44px] leading-[1.02] text-balance sm:text-6xl lg:text-[76px] lg:leading-[0.98]">Every shipment has one truth.</h1>
          <p className="mx-auto mt-5 max-w-[36rem] text-[16px] leading-relaxed text-muted-ink sm:text-[17px]">An Indian exporter sends nine papers with every shipment. NiryatIQ reads them all, finds where they disagree, and writes the pack from one checked record. Inside XportPRO, through an API.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <Link href="/app?tour=1" data-testid="hero-tour" className={cn(btn.primary, "h-12 px-6 text-[15px] md:h-12")}>Start the judge tour <ArrowRight className="size-4" aria-hidden /></Link>
            <Link href="/app/s/SHP-118" className={cn(btn.secondary, "h-12 px-6 text-[15px] md:h-12")}>Open the live desk</Link>
          </div>
        </div>
      </div>
    <RevopsPipelineHero hideCopy
      showNavbar={false}
      headline="Every shipment has one truth."
      subtitle="NiryatIQ reads the buyer's order, the invoice, the packing list and the supplier's bill, in any format. It finds where they disagree, tells you what to fix and why, and writes the rest from one verified record. Inside XportPRO, through an API."
      ctaLabel="Start the judge tour"
      ctaHref="/app?tour=1"
      secondaryCtaLabel="Open the live desk"
      secondaryCtaHref="/app/s/SHP-118"
      connectLabel="Read"
      syncLabel="Verify"
      sources={SOURCES}
      destinations={DESTS}
      presets={PRESETS}
      defaultPresetId="ready"
      showPartnerStrip={false}
      partners={[]}
      animatePulses={heroInView}
    />
    </div>
  );
}
