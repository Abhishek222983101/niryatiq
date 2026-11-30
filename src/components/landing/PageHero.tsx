import { cn } from "@/lib/utils";
import { GridPattern } from "@/components/ui/grid-pattern";
import { Eyebrow } from "./Frame";

/** Header block for the inner marketing pages (Product, Trust, Pricing): same framed grid as the landing sections. */
export function PageHero({ eyebrow, title, children, className }: { eyebrow: string; title: string; children?: React.ReactNode; className?: string }) {
  return (
    <section className="relative border-b border-hairline">
      <div className={cn("relative mx-auto w-full max-w-[1200px] overflow-hidden border-x border-hairline px-5 pb-14 pt-16 md:px-10 md:pb-20 md:pt-24", className)}>
        <GridPattern
          width={44}
          height={44}
          className="pointer-events-none absolute inset-0 size-full stroke-[var(--hairline)] [mask-image:radial-gradient(ellipse_at_top_left,white,transparent_70%)]"
        />
        <div className="relative">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="font-display max-w-[20ch] text-[40px] leading-[1.02] text-balance md:text-[64px]">{title}</h1>
          {children && <p className="mt-5 max-w-[56ch] text-[16px] leading-7 text-muted-foreground md:text-[18px]">{children}</p>}
        </div>
      </div>
    </section>
  );
}
