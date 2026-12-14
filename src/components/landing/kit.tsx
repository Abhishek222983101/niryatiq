import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CornerFrame } from "@/components/ui/CornerFrame";
import { cn } from "@/lib/utils";

/**
 * The landing's section grammar, taken from the two reference sites: a serif headline and one lead on the left, up to three
 * plain term/description items and a text link, and on the right a framed `[ example ]` that is alive. Nothing else.
 */
export type Item = { term: string; text: React.ReactNode };

export function Split({ title, lead, items, cta, widget, reverse, wide, id }: {
  title: React.ReactNode; lead?: React.ReactNode; items?: Item[]; cta?: { href: string; label: string }; widget: React.ReactNode; reverse?: boolean; wide?: boolean; id?: string;
}) {
  return (
    <div id={id} className={cn("grid items-center gap-10 lg:gap-14", wide ? "lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]")}>
      <div className={cn(reverse && "lg:order-2")}>
        <h2 className="h-lg max-w-[13ch] text-balance">{title}</h2>
        {lead && <p className="lead mt-5 max-w-[44ch]">{lead}</p>}
        {items && (
          <dl className="mt-8 grid gap-5">
            {items.map((i) => (
              <div key={i.term} className="nq-rise">
                <dt className="text-[15.5px] font-medium">{i.term}</dt>
                <dd className="mt-0.5 text-[14.5px] leading-6 text-muted-ink">{i.text}</dd>
              </div>
            ))}
          </dl>
        )}
        {cta && <Link href={cta.href} className="group mt-8 inline-flex items-center gap-1.5 text-[15px] font-medium text-ink underline decoration-hairline-strong underline-offset-[6px] transition-colors hover:decoration-ink">{cta.label}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></Link>}
      </div>
      <div className={cn("min-w-0", reverse && "lg:order-1")}>{widget}</div>
    </div>
  );
}

/** The framed, dotted, bracketed panel every live example lives in. */
export function Widget({ label = "example", className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  return <CornerFrame label={label} className={cn("border border-hairline", className)}>{children}</CornerFrame>;
}

/** A small card inside a widget: mono caption, content, one plain sentence. */
export function Panel({ caption, children, tone, className }: { caption: string; children: React.ReactNode; tone?: "key" | "risk" | "good"; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-[8px] border bg-surface/95 p-3.5", tone === "key" ? "border-signal/50" : tone === "risk" ? "border-v-mismatch/45" : tone === "good" ? "border-v-match/45" : "border-hairline-strong", className)}>
      <p className="font-mono text-[11.5px] text-muted-foreground">{caption}</p>
      <div className="mt-2.5 flex min-h-0 flex-1 flex-col justify-center">{children}</div>
    </div>
  );
}

/** A section heading used when a section is a single wide thing (no split): eyebrow-free, serif, one lead. */
export function Heading({ title, lead, className }: { title: React.ReactNode; lead?: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <h2 className="h-lg max-w-[18ch] text-balance">{title}</h2>
      {lead && <p className="lead mt-5 max-w-[52ch]">{lead}</p>}
    </div>
  );
}
