"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { guideFor } from "@/content/guides";

/** Floating "How this page works" button (bottom-right) and the right-hand sheet. Content: src/content/guides.ts. */
export function PageGuide() {
  const path = usePathname();
  const g = guideFor(path);
  if (!g) return null;
  return (
    <Sheet>
      <SheetTrigger data-testid="page-guide" className="fixed bottom-3 right-3 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-hairline-strong bg-surface/95 px-3.5 text-[13px] text-ink shadow-[0_6px_20px_rgb(9_9_11/0.10)] backdrop-blur transition-[border-color,transform] hover:border-ink/40 active:scale-[0.98] md:bottom-5 md:right-5 md:h-10 [html[data-tour]_&]:bottom-[104px] md:[html[data-tour]_&]:bottom-[88px]">
        <CircleHelp className="size-4 text-signal" strokeWidth={1.75} aria-hidden /> How this page works
      </SheetTrigger>
      <SheetContent side="right" showCloseButton className="w-[92vw] max-w-[440px] gap-0 overflow-y-auto border-l border-hairline bg-background p-0 text-foreground">
        <SheetHeader className="border-b border-hairline px-5 py-5">
          <SheetTitle className="text-[22px] font-medium leading-7 text-foreground">{g.title}</SheetTitle>
          <SheetDescription className="text-[15px] leading-6 text-muted-foreground">{g.proves}</SheetDescription>
        </SheetHeader>
        <div className="space-y-6 px-5 py-5">
          <section>
            <h3 className="text-[13px] font-medium text-muted-foreground">Try it</h3>
            <ol className="mt-3 space-y-3">
              {g.steps.map((s, n) => (
                <li key={n} className="flex gap-3">
                  <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-hairline-strong font-mono text-[11.5px]">{n + 1}</span>
                  <p className="text-[14.5px] leading-6"><span className="font-medium">{s.click}</span><span className="text-muted-foreground"> → {s.see}</span></p>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h3 className="text-[13px] font-medium text-muted-foreground">What this covers in the problem statement</h3>
            <ul className="mt-2 space-y-1.5 text-[14px] leading-6">{g.covers.map((c) => <li key={c} className="flex gap-2"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink" aria-hidden />{c}</li>)}</ul>
          </section>
          {g.links.length > 0 && (
            <section>
              <h3 className="text-[13px] font-medium text-muted-foreground">Read more</h3>
              <div className="mt-2 flex flex-wrap gap-2">{g.links.map((p) => <Link key={p.href} href={p.href} className="inline-flex h-9 items-center rounded-sm border border-hairline-strong px-2.5 font-mono text-[12px] text-stamp hover:border-stamp">{p.label}</Link>)}</div>
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
