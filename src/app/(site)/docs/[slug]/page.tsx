import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/docs/Markdown";
import { PrevNext, Toc } from "@/components/docs/DocsShell";
import { EmptyState } from "@/components/kit";
import { loadDocs, toNav } from "@/lib/docs/load";

export function generateStaticParams() { return loadDocs().map((d) => ({ slug: d.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = loadDocs().find((x) => x.slug === slug);
  return d ? { title: `${d.title} · NiryatIQ docs`, description: d.summary } : {};
}

export default function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={<div className="min-h-[60vh]" aria-busy />}><DocBody params={params} /></Suspense>;
}

async function DocBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const docs = loadDocs();
  const i = docs.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const d = docs[i];
  return (
    <div className="grid gap-10 px-5 py-10 md:px-12 md:py-14 xl:grid-cols-[minmax(0,1fr)_200px]">
      <article className="min-w-0 max-w-[78ch]" data-testid={`doc-${d.slug}`}>
        <p className="text-[13px] text-muted-foreground">{d.group}</p>
        <h1 className="h-lg mt-1">{d.title}</h1>
        {d.summary && <p className="lead mt-4">{d.summary}</p>}
        <div className="prose-nq mt-8">
          {d.ready ? <Markdown source={d.body} /> : <EmptyState title="This page is being written">The reference for {d.title.toLowerCase()} lands with the API. Until then the full contract is in <a className="text-signal underline underline-offset-2" href="/openapi.json">openapi.json</a>.</EmptyState>}
        </div>
        <PrevNext prev={docs[i - 1] && toNav(docs[i - 1])} next={docs[i + 1] && toNav(docs[i + 1])} />
      </article>
      <Toc headings={d.headings} />
    </div>
  );
}
