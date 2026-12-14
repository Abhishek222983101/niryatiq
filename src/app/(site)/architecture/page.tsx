import type { Metadata } from "next";
import { Frame } from "@/components/landing/Frame";
import { LiveArchitecture } from "@/components/site/LiveArchitecture";
import { SitePageHeader } from "@/components/site/SitePageHeader";
import { isFinal, loadReports } from "@/lib/ui/reports";

export const metadata: Metadata = { title: "Live architecture · NiryatIQ", description: "Every module of NiryatIQ as a container on the quay, waking when its agent runs." };

const LAYERS = [
  ["Host", "XportPRO calls the API; the app and the embeddable panel use the same calls."],
  ["API v1", "REST with OpenAPI 3.1, API keys, idempotency, signed webhooks and a read-only MCP server."],
  ["Agents", "Mailroom, Reader, Examiner, Customs desk, Clerk, Dispatcher and Archivist, each a set of queued jobs."],
  ["Core", "One versioned truth record per shipment, an append-only audit log, single-use approvals, a Postgres job queue."],
  ["Models", "OCR and a language model read; our fine-tuned niryat-hs-v1 classifies HS codes; rules make every decision."],
  ["Data", "Neon Postgres with pgvector; originals stored by SHA-256; every fact version kept."],
] as const;

export default function Architecture() {
  const { coverage } = loadReports();
  const tests = isFinal(coverage) && coverage.modules ? coverage.modules : null;
  return (
    <>
      <SitePageHeader title="The system, running live">Each module is a container on the quay. It lights up when its agent really runs: the page reads the job queue and the audit trail every 1.5 seconds. When nothing is running, it replays the last real run and says so.</SitePageHeader>
      <Frame id="yard" inner="py-10 md:py-14"><LiveArchitecture tests={tests} /></Frame>
      <Frame id="layers" tone="muted" inner="py-12 md:py-16">
        <h2 className="h-lg max-w-[16ch]">Six layers, one record in the middle.</h2>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-[14px] border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
          {LAYERS.map(([t, d], i) => (
            <li key={t} className="bg-surface p-6">
              <p className="font-mono text-[12px] text-signal">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-2 text-[19px] font-medium">{t}</h3>
              <p className="mt-1.5 text-[15px] leading-6 text-muted-ink">{d}</p>
            </li>
          ))}
        </ol>
      </Frame>
    </>
  );
}
