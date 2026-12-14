import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { Frame } from "@/components/landing/Frame";
import { Markdown } from "@/components/docs/Markdown";
import { SitePageHeader } from "@/components/site/SitePageHeader";
import { EmptyState } from "@/components/kit";

export const metadata: Metadata = { title: "HS model card · NiryatIQ" };

export default function ModelCard() {
  let md: string | null = null;
  try { md = fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "ml/reports/MODEL-CARD.md"), "utf8"); } catch { md = null; }
  return (
    <>
      <SitePageHeader title="HS model card">What the classifier is for, what it was trained on, how it was measured, and where it fails.</SitePageHeader>
      <Frame inner="py-12 md:py-16">
        {md ? <article className="prose-nq max-w-[76ch]"><Markdown source={md} /></article> : <EmptyState title="The model card is not written yet">It is produced with the model report. <Link href="/proof" className="text-signal underline underline-offset-2">Back to the measured results</Link>.</EmptyState>}
      </Frame>
    </>
  );
}
