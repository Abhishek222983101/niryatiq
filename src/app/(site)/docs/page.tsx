import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProofChip } from "@/components/kit";
import { loadDocs } from "@/lib/docs/load";

export const metadata: Metadata = { title: "Developer docs · NiryatIQ", description: "Plug NiryatIQ into XportPRO with an API key: REST, webhooks, an embeddable panel and read-only MCP tools." };

export default function DocsIndex() {
  const docs = loadDocs();
  return (
    <div className="px-5 py-12 md:px-12 md:py-16">
      <h1 className="h-lg max-w-[18ch]">Plug it in with an API key.</h1>
      <p className="lead mt-5 max-w-[56ch]">Four ways in: REST for your backend, webhooks for events, one script tag for a panel inside your own screens, and read-only tools for agents.</p>
      <div className="mt-6 flex flex-wrap gap-2"><ProofChip href="/openapi.json" label="openapi.json" /><ProofChip href="/llms.txt" label="llms.txt" /></div>
      <ul className="mt-10 grid gap-3 md:grid-cols-2" data-testid="docs-index">
        {docs.map((d) => (
          <li key={d.slug}>
            <Link href={`/docs/${d.slug}`} className="group flex h-full flex-col rounded-[10px] border border-hairline bg-surface p-5 transition-colors hover:border-ink/40">
              <span className="flex items-center justify-between gap-3 text-[17px] font-medium">{d.title}<ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
              <span className="mt-1.5 text-[14.5px] leading-6 text-muted-ink">{d.summary}</span>
              {!d.ready && <span className="mt-3 font-mono text-[12px] text-muted-foreground">coming soon</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
